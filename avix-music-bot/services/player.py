"""AVIX MUSIC — Per-chat playback state machine & queue manager."""

from __future__ import annotations

import random
import time
from dataclasses import dataclass, field
from typing import Dict, List, Optional

from services.music_search import Track


@dataclass
class ChatPlayerState:
    chat_id: int
    current: Optional[Track] = None
    queue: List[Track] = field(default_factory=list)
    history: List[Track] = field(default_factory=list)
    is_playing: bool = False
    is_paused: bool = False
    volume: int = 80
    shuffle: bool = False
    repeat_mode: str = "off"  # off | one | all
    elapsed_offset: float = 0.0
    started_at: Optional[float] = None
    last_message_id: Optional[int] = None

    def elapsed_seconds(self) -> int:
        total = self.current.duration if self.current else 0
        raw = self.elapsed_offset
        if self.is_playing and not self.is_paused and self.started_at is not None:
            raw += max(0.0, time.monotonic() - self.started_at)
        secs = int(raw)
        return min(secs, total) if total > 0 else secs

    def status_label(self) -> str:
        if not self.current:
            return "STOPPED"
        if self.is_paused:
            return "PAUSED"
        if self.is_playing:
            return "PLAYING"
        return "STOPPED"


class PlaybackManager:
    def __init__(self, max_queue_size: int = 100) -> None:
        self.max_queue_size = max_queue_size
        self._states: Dict[int, ChatPlayerState] = {}

    def get(self, chat_id: int) -> ChatPlayerState:
        if chat_id not in self._states:
            self._states[chat_id] = ChatPlayerState(chat_id=chat_id)
        return self._states[chat_id]

    def play_now(self, chat_id: int, track: Track) -> ChatPlayerState:
        state = self.get(chat_id)
        if state.current is not None:
            state.history.append(state.current)
            state.history = state.history[-50:]
        state.current = track
        state.is_playing = True
        state.is_paused = False
        state.elapsed_offset = 0.0
        state.started_at = time.monotonic()
        return state

    def enqueue(self, chat_id: int, track: Track) -> int:
        state = self.get(chat_id)
        if len(state.queue) >= self.max_queue_size:
            raise ValueError("Queue limit reached")
        state.queue.append(track)
        return len(state.queue)

    def remove_from_queue(self, chat_id: int, index: int) -> Optional[Track]:
        state = self.get(chat_id)
        if 0 <= index < len(state.queue):
            return state.queue.pop(index)
        return None

    def clear_queue(self, chat_id: int) -> int:
        state = self.get(chat_id)
        count = len(state.queue)
        state.queue.clear()
        return count

    def pause(self, chat_id: int) -> bool:
        state = self.get(chat_id)
        if not state.current or state.is_paused or not state.is_playing:
            return False
        state.elapsed_offset = float(state.elapsed_seconds())
        state.started_at = None
        state.is_paused = True
        return True

    def resume(self, chat_id: int) -> bool:
        state = self.get(chat_id)
        if not state.current or not state.is_paused:
            return False
        state.is_paused = False
        state.is_playing = True
        state.started_at = time.monotonic()
        return True

    def replay(self, chat_id: int) -> bool:
        state = self.get(chat_id)
        if not state.current:
            return False
        state.elapsed_offset = 0.0
        state.is_paused = False
        state.is_playing = True
        state.started_at = time.monotonic()
        return True

    def stop(self, chat_id: int) -> None:
        state = self.get(chat_id)
        state.current = None
        state.is_playing = False
        state.is_paused = False
        state.elapsed_offset = 0.0
        state.started_at = None

    def skip(self, chat_id: int) -> Optional[Track]:
        state = self.get(chat_id)
        if state.repeat_mode == "one" and state.current is not None:
            self.replay(chat_id)
            return state.current

        if not state.queue:
            if state.repeat_mode == "all" and state.current is not None:
                self.replay(chat_id)
                return state.current
            self.stop(chat_id)
            return None

        if state.repeat_mode == "all" and state.current is not None:
            state.queue.append(state.current)

        next_idx = random.randrange(len(state.queue)) if state.shuffle else 0
        next_track = state.queue.pop(next_idx)
        self.play_now(chat_id, next_track)
        return next_track

    def previous(self, chat_id: int) -> Optional[Track]:
        state = self.get(chat_id)
        if not state.history:
            if state.current is not None:
                self.replay(chat_id)
                return state.current
            return None
        prev_track = state.history.pop()
        if state.current is not None:
            state.queue.insert(0, state.current)
        state.current = prev_track
        state.is_playing = True
        state.is_paused = False
        state.elapsed_offset = 0.0
        state.started_at = time.monotonic()
        return prev_track

    def set_volume(self, chat_id: int, volume: int) -> int:
        state = self.get(chat_id)
        state.volume = max(0, min(100, int(volume)))
        return state.volume

    def toggle_shuffle(self, chat_id: int) -> bool:
        state = self.get(chat_id)
        state.shuffle = not state.shuffle
        return state.shuffle

    def cycle_repeat(self, chat_id: int) -> str:
        state = self.get(chat_id)
        order = ["off", "all", "one"]
        idx = order.index(state.repeat_mode) if state.repeat_mode in order else 0
        state.repeat_mode = order[(idx + 1) % len(order)]
        return state.repeat_mode
