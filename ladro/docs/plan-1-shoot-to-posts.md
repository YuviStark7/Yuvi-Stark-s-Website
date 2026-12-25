# LADRO stage 1: shoot to posts. Implementation plan

> Executed natively in one session, task by task.

**Goal:** `python -m ladro.engine.build --art 5` turns one painting, plus any footage or voice, into a checked, scheduled pack.
**Architecture:** the site's `ARTWORK_ROWS` is the only catalogue. Claude writes `copy.json`; scripts render, check it against the catalogue, and schedule.
**Tech stack:** Python 3, OpenCV, NumPy, Pillow, fontTools, ffmpeg, faster-whisper.
**Spec:** `ladro/docs/design.md`

## Global constraints
- Reels 1080x1920, 30 fps, H.264, yuv420p, AAC track. Carousels 1080x1350. Stories 1080x1920.
- Fonts Montserrat and Inter from `fonts/`.
- Reel text stays between y=285 and y=1500, and x=90 to x=990.
- Output goes to `ladro/packs/`, footage to `ladro/inbox/`; both git-ignored.

## Review focus
- Sold painting: copy must not say it is available, and no buying post is scheduled.
- Landscape sheets (ids 18 to 22) must fill a vertical frame without cropping the face away.
- iPhone clips: rotated, HEVC, HDR or variable frame rate must come out upright at 30 fps.
- A clip with no sound must still build.
- A voice note longer than the footage must not end on a frozen or black frame.

## Tasks
- [x] 1. `catalog.py`: `load_catalog(root) -> dict[int, Artwork]`. Tests: 24 works, id 3 sold, escaped apostrophe read correctly, every image exists.
- [x] 2. `sheet.py`: `load_sheet(path) -> ndarray` (paper cut from backdrop), `ink_layer(sheet)`, `arrival(sheet, seeds)`. Tests: sheet ratio within 6% of the catalogue size for all 24; ink layer has less colour than the original.
- [x] 3. `reels.py`: `bleed`, `closer`, `split`. Tests: size, fps, duration, first frame not blank, last frame not black.
- [x] 4. `stills.py`: carousel, stories, LinkedIn image. Tests: sizes and count.
- [x] 5. `footage.py` and `words.py`: normalise, choose best moments, process reel, voice reel, talking reel, captions. Tests: the clip cases in Review focus.
- [x] 6. `check.py`: wrong price, wrong size, sold-as-available, invented scarcity and banned words are all refused.
- [x] 7. `schedule.py`: no channel gets the same file twice; no two posts at one time on one channel; sold works get no buying post.
- [x] 8. `build.py`, brand files, the Claude skill, and one real pack reviewed by eye.
