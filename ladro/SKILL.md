---
name: ladro
description: Turn Yuvi's paintings, footage and voice notes into finished, checked, scheduled posts for Instagram, TikTok, YouTube, LinkedIn and Substack. Use when Yuvi says "LADRO", drops clips or a voice note, or asks for posts, reels or content for a painting.
---

# LADRO

Yuvi paints and films; you do the rest. Yuvi is not a developer, so show results in plain words. Read `ladro/brand/voice.md` and `ladro/brand/audience.md` first.

1. **Set up** if needed: `pip install -r ladro/requirements.txt`. ffmpeg must be present.
2. **Match the drop to a painting** in the shop list (`load_catalog()` in `ladro/engine/catalog.py`). Look at the painting. If it is not in the shop yet, ask for title, size, medium, year and price; never guess them. Put files in `ladro/inbox/` (never committed: this repository is public).
3. **Point the camera:** if the painting has no entry in `ladro/brand/focus.json`, look at the sheet and add five points: main eye, second eye or feature, mouth, a strong ink detail, a strong colour detail.
4. **Listen:** `transcribe()` in `ladro/engine/words.py`. Correct misheard names in the saved `.words.json` without changing the times.
5. **Write `copy.json`** with: `hook` (title in 2 to 4 short lines), `slides` (2), `closer` (4), `captions` for `instagram`, `tiktok`, `youtube` (keys `bleed`, `closer`, `split`, plus `process`, `voice`, `talk` when that material exists; Instagram and TikTok also `carousel`), `instagram_story` (3), `linkedin`, `substack_note`, `search` (`title`, `description`, `alt`), and `letter` (`title`, `body`) only when there is a voice note.
6. **Build:** `python -m ladro.engine.build --art ID --copy FILE [--clips ...] [--voice FILE] [--talk FILE] [--start YYYY-MM-DD]`. It refuses untrue or pushy words. Fix the words, never the checker.
7. **Look before showing:** pull frames from every video. Is the type readable, is the face uncovered at the end, does the label match the shop?
8. **Show Yuvi** the pack. Nothing is posted until posting has been switched on with Yuvi's clear yes.

Never: invent a memory, buyer, price or deadline; present an AI image as a painting; repost other people's work; post the half-ink edit without the real painting beside it.
