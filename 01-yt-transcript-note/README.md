# 🧩 YT Note — 유튜브 자막·타임스탬프 노트 추출기 (Chrome Extension, Manifest V3)

유튜브 영상의 **자막과 타임스탬프를 한 번에 깔끔한 마크다운 노트**로 정리해 주는 크롬 확장 프로그램입니다.
복사한 노트를 **ChatGPT·Claude에 그대로 붙여넣으면 AI 요약 프롬프트**로 바로 쓸 수 있고, `.md` 파일로 저장해 노션·옵시디언에 넣을 수도 있습니다.
외부 서버·계정·트래킹 없이 **100% 브라우저 안에서만** 동작합니다.

> 제작 위치: `chrome-extensions/01-yt-transcript-note/` · 버전 `1.0.0` · Manifest V3 · 의존성 0

![store screenshot 1](store/screenshots/01-hero-ko-light.png)

---

## 1. 주요 기능

| 구분 | 기능 |
|---|---|
| 자막 추출 | `youtube.com/watch*` 현재 영상의 **제목·채널·URL·길이·자막** 추출 |
| 1차 경로 | `ytInitialPlayerResponse.captionTracks` 안전 파싱 → 유튜브 timedtext(JSON3/XML) 파싱 |
| 2차 경로 | **DOM 자막 패널 파싱** — "스크립트 표시" 버튼을 눌러 `ytd-transcript-segment-renderer` / 새 `transcript-segment-view-model` 행을 읽고, 직접 연 패널은 원상 복구 |
| 자막 없음 | 자막이 없거나 패널을 열 수 없으면 명확한 **안내 메시지**(영상 제목과 함께) |
| 자막 언어 | 수동/자동 자막 트랙 목록에서 언어 선택 (기본: UI 언어 우선, 수동 자막 선호) |
| 옵션 | **타임스탬프 포함 ON/OFF**, **AI 요약 프롬프트 헤더 ON/OFF** (실시간 미리보기) |
| 내보내기 | **Markdown 복사**(클립보드 + 성공 피드백), **`.md` 파일 다운로드**(`yt-note_제목_YYYY-MM-DD.md`) |
| 통계 | **글자수(공백 제외)·단어수·줄 수·예상 읽기 시간** 실시간 표시 |
| UI | 모던 라이트/다크 테마(시스템/라이트/다크 순환), **한국어 ↔ English** 토글, 400px 팝업 |
| Freemium | 무료 체험 전부 개방 + `config.js`에 **Pro 자리 표시**(일괄 내보내기·노션·옵시디언·원클릭 AI 등). 결제·차단 없음 |
| 데모 | `popup.html?demo=1` — 크롬 API 없이 샘플 영상으로 UI 미리보기(스토어 스크린샷에 사용) |

### 화면

| 라이트 (KO) | 다크 (EN) |
|---|---|
| ![popup ko light](store/screenshots/popup-ko-light.png) | ![popup en dark](store/screenshots/popup-en-dark.png) |

---

## 2. 파일 구조

```
chrome-extensions/01-yt-transcript-note/
├── manifest.json              # Manifest V3 (default_locale ko, permissions 최소화)
├── popup.html / popup.css / popup.js   # 팝업 UI + 컨트롤러
├── content.js                 # 유튜브 페이지 자막 추출 (captionTracks → DOM 패널 → 없음)
├── background.js              # 서비스 워커: timedtext fetch 대행(허용 URL 검증)
├── config.js                  # 설정 파일 · Freemium/Pro 확장 포인트 (요금제·기능 등급표)
├── demo.js                    # 데모 데이터 (?demo=1, 스토어 스크린샷용)
├── lib/
│   ├── core.js                # 순수 로직: 타임스탬프·병합·파서·통계·Markdown·파일명
│   └── i18n.js                # ko/en UI 문자열
├── icons/
│   ├── icon16.png · icon48.png · icon128.png   # Pillow 생성
├── _locales/
│   ├── ko/messages.json       # 확장 이름·설명 (기본)
│   └── en/messages.json
├── store/
│   ├── promo-tile-440x280.png # 웹스토어 프로모션 타일
│   ├── icon-512.png
│   └── screenshots/           # 팝업 원본 2장 + 1280×800 스토어용 5장
├── tools/
│   ├── generate_icons.py      # 아이콘·프로모션 타일 재생성 (Pillow + numpy)
│   ├── store_stage.html       # 스토어 스크린샷 조합용 1280×800 스테이지
│   └── screenshot_store.py    # 스크린샷 일괄 렌더링 (Playwright)
├── tests/
│   ├── core.test.js           # node:test — 핵심 로직 27개
│   ├── package.test.js        # node:test — manifest/아이콘/로케일/문법/무원격 8개
│   ├── e2e_demo.py            # (선택) 팝업 UI E2E — 헤드리스 Chromium
│   ├── e2e_content_fixture.py # (선택) content.js 계약 테스트 — 유튜브 유사 픽스처
│   └── fixtures/              # 픽스처 페이지 + timedtext.json3
└── README.md
```

---

## 3. 설치 방법 (개발자 모드)

1. 크롬에서 주소창에 `chrome://extensions` 입력 → 우측 상단 **개발자 모드** 켜기
2. **압축해제된 확장 프로그램을 로드합니다** 클릭
3. 이 폴더(`chrome-extensions/01-yt-transcript-note`)를 선택
4. 툴바의 퍼즐 아이콘 → **YT Note** 를 고정(pin)
5. 유튜브 `youtube.com/watch?v=…` 영상을 연 뒤 툴바의 YT Note 아이콘 클릭

- 요구 사항: Chrome 102+ (Manifest V3, `chrome.scripting` MAIN world)
- UI 확인만 해 보고 싶다면: 확장 폴더의 `popup.html?demo=1` 을 로컬 서버로 열면 샘플 데이터로 팝업이 동작합니다.
  ```bash
  cd chrome-extensions/01-yt-transcript-note && python3 -m http.server 8765
  # 브라우저에서 http://127.0.0.1:8765/popup.html?demo=1
  ```

---

## 4. 사용 방법

1. 유튜브 영상 페이지에서 YT Note 아이콘 클릭 → 자동으로 자막 추출 시작
2. 상단 카드에서 **영상 제목·채널·길이·자막 출처**(`수동 자막` / `자동 자막` / `자막 패널`) 확인
   - 자막이 여러 언어면 **자막 언어** 드롭다운에서 변경
3. **내보내기 옵션**에서 `타임스탬프 포함`, `AI 요약 프롬프트 헤더`를 켜고 끄기 (미리보기·통계 즉시 갱신)
4. **Markdown 복사** 또는 **.md 다운로드** — 파일명은 `yt-note_<제목>_<YYYY-MM-DD>.md`
5. 노션·옵시디언에 붙여넣거나, ChatGPT·Claude에 그대로 붙여넣어 요약 요청

### 출력 예시 (한국어, 모든 옵션 ON)

```markdown
## AI 요약용 프롬프트

> 아래 유튜브 영상의 자막 노트를 바탕으로 ① 핵심 요약(5줄 이내) ② 주요 논점과 근거 ③ 타임스탬프별 인사이트 ④ 바로 실행할 수 있는 항목을 한국어로 정리해 주세요.
>
> - 영상: 2027년 AI 트렌드 완전 정리 — 에이전트 · 온디바이스 · 일의 변화
> - 채널: 테크 인사이트
> - 링크: https://www.youtube.com/watch?v=YTNoteDemo1
> - 길이: 6:28

---

# 2027년 AI 트렌드 완전 정리 — 에이전트 · 온디바이스 · 일의 변화
> 테크 인사이트 · 6:28 · [원본 영상](https://www.youtube.com/watch?v=YTNoteDemo1) · 한국어

## 자막 노트

- [0:00] 안녕하세요, 테크 인사이트입니다. 오늘은 2027년 AI 업계를 관통할 세 가지 큰 흐름을 정리해 보겠습니다.
- [0:12] 첫 번째 키워드는 바로 AI 에이전트입니다. …
```

타임스탬프를 끄면 짧은 자막 조각을 문단 단위(약 400자)로 합친 깔끔한 산문 노트가 됩니다.

---

## 5. 동작 원리

```
[팝업 popup.js]
   │ 1) 탭 URL 확인 (activeTab) → youtube.com/watch?v=… 인지 검사
   │ 2) chrome.scripting.executeScript(world:"MAIN") 로
   │    window.ytInitialPlayerResponse 의 videoDetails + captionTracks 라이트 클론 획득
   ▼ 3) chrome.tabs.sendMessage { type:'YTNOTE_EXTRACT', options:{ track, page, uiLang } }
[콘텐츠 스크립트 content.js]  (lib/core.js 공유)
   ├─ 1차: captionTracks 안전 파싱(주입 데이터 없으면 <script> 태그에서 extractJsObject 로 파싱)
   │        → pickTrack → timedtext fetch(JSON3 → 실패 시 원본 XML/srv3)
   │        (페이지 fetch 실패 시 background.js 가 https://*.youtube.com/api/timedtext 만 대행)
   ├─ 2차: DOM 자막 패널 — "스크립트 표시" 버튼 클릭 → 세그먼트 로딩 대기·스크롤 →
   │        ytd-transcript-segment-renderer / transcript-segment-view-model 파싱 →
   │        우리가 연 패널만 닫아 원상 복구
   └─ 3차: 아무것도 없으면 { source:'none' } → 팝업이 "자막을 찾을 수 없어요" 안내
[팝업 popup.js]
   └─ lib/core.js formatMarkdown() → 미리보기 + getStats() + 복사/다운로드

[background.js]
   └─ YTNOTE_FETCH: https + *.youtube.com + path === /api/timedtext 인 URL만 fetch (오픈 프록시 방지)
```

### 핵심 로직 (`lib/core.js`)

| 함수 | 역할 |
|---|---|
| `formatTimestamp` / `parseTimestamp` | `0:05`, `1:02:03` ↔ 초 변환 |
| `mergeCues(cues, {maxChars, maxGapSec})` | 자막 조각 병합(간격 초과·길이 초과 시 분리, 연속 중복 제거) |
| `parseJson3` / `parseTranscriptXml` | timedtext JSON3 및 `<text start>`·`<p t><s>` XML 파싱 + 엔티티 디코딩 |
| `extractCaptionTracks` / `normalizeCaptionTracks` | `ytInitialPlayerResponse`에서 트랙 안전 추출(어떤 입력에도 예외 없음) |
| `pickTrack` | 요청 트랙 > 선호 언어(수동 > 자동) > 첫 트랙 |
| `extractJsObject(source, name)` | 중괄호·문자열 이스케이프를 존중하는 `var ytInitialPlayerResponse = {…}` 파서 |
| `extractVideoDetails` | 제목·채널·길이·videoId 안전 추출 |
| `estimateReadingTime` | 한국어/CJK 500자·분 + 라틴 단어 230단어·분 가중 모델 |
| `getStats` | 글자수(공백 제외/포함)·단어수·줄 수·읽기 시간 |
| `formatMarkdown` | 프롬프트 헤더/타임스탬프 ON·OFF, ko/en 템플릿, 빈 자막 방어 |
| `slugifyFilename` | `yt-note_<제목>_<YYYY-MM-DD>.md` 안전 파일명 |

### 권한 사용 사유 (스토어 제출용)

| 권한 | 왜 필요한가 |
|---|---|
| `storage` | UI 설정(언어, 테마, 토글)만 `chrome.storage.local`에 기기 저장 |
| `activeTab` | 팝업을 연 순간의 현재 탭 URL이 `youtube.com/watch` 인지 확인 |
| `scripting` | 페이지 MAIN 월드에서 `ytInitialPlayerResponse` 읽기 + 확장 리로드 후 콘텐츠 스크립트 온디맨드 주입 |
| `host_permissions: *://*.youtube.com/*` | 유튜브 페이지 DOM 읽기, 유튜브 자체 timedtext 자막 요청. **다른 호스트 접근 없음** |

- 원격 코드 없음(모든 JS가 패키지에 포함), `eval`·외부 스크립트·외부 API 없음
- `config.js`의 유일한 원격 후보는 빈 문자열 자리(`purchaseUrl`)뿐

---

## 6. Freemium / Pro 확장 포인트 (`config.js`)

`config.js` 하나만 수정하면 무료 범위와 Pro 자리 표시를 조정할 수 있습니다.

- **현재 정책(무료 체험)**: 모든 무료 기능이 제한 없이 동작. 결제·로그인·차단 없음.
- `features` 등급표
  - `tier: 'free'`, `enabled: true` — 자막 추출, 타임스탬프, 프롬프트 헤더, 복사, 다운로드, 언어 전환
  - `tier: 'pro'`, `enabled: false`, `placeholder: true` — 팝업 하단에 `🔒` 배지로만 노출되고 클릭하면 "Pro 출시 예정" 토스트
    - `batchExport` 재생목록·채널 일괄 내보내기(ZIP/MD/CSV)
    - `notionExport` Notion API로 노트 페이지 자동 생성
    - `aiSummary` 내 API 키로 GPT·Claude·Gemini 요약 원클릭 실행
    - `obsidian` Obsidian 볼트 자동 저장(YAML front-matter·태그)
    - `customTemplate` 사용자 마크다운 템플릿
    - `srtExport` SRT/VTT 내보내기
- `limits.free` — `dailyExports` / `maxChars` / `maxVideoMinutes` 모두 `null`(무제한)
- `pricing.plans` — 제안 가격이 데이터로 들어 있음(아래 7.4 참고)
- Pro 출시 시: `purchaseUrl`에 결제 페이지를 넣고 `popup.js`의 `isProUnlocked()`(또는 한 곳의 게이트)만 연결하면 됩니다.

---

## 7. Chrome Web Store 등록 자료

### 7.1 제목 (Title)

| 언어 | 제목 | 글자 수 (제한 45) |
|---|---|---|
| 한국어 | **YT Note — 유튜브 자막·타임스탬프 노트** | 25 |
| English | **YT Note — YouTube Captions to Markdown Notes** | 44 |

> `_locales/*/messages.json`의 `extName`은 매니페스트 이름(제한 75자)으로 `YT Note — YouTube Transcript & Timestamp Notes`(46자)를 사용합니다. 스토어 제목은 위 44자 버전을 권장합니다.

### 7.2 짧은 설명 (Short description, 제한 132자)

| 언어 | 문구 | 글자 수 |
|---|---|---|
| 한국어 | 유튜브 자막과 타임스탬프를 한 번에 마크다운 노트로! 복사, .md 다운로드, AI 요약 프롬프트까지 — 서버 없이 브라우저에서만 동작합니다. | 79 |
| English | Turn YouTube captions into clean timestamped Markdown notes. Copy, download .md, and add an AI summary prompt — 100% local. | 123 |

### 7.3 상세 설명 (Description)

**한국어**

```
유튜브 영상을 보다가 "이 내용 나중에 정리해야지" 하고 넘긴 적 있으신가요?
YT Note는 지금 보고 있는 유튜브 영상의 자막을 한 번에 깔끔한 마크다운 노트로 바꿔 줍니다.

■ 이런 걸 할 수 있어요
• 타임스탬프 노트 — 자막을 읽기 좋은 단위로 합쳐 [분:초] 타임스탬프와 함께 정리
• AI 요약 프롬프트 헤더 — ChatGPT·Claude에 그대로 붙여넣으면 핵심 요약, 타임스탬프별 인사이트, 실행 항목을 정리해 주는 지시문을 자동으로 첨부
• Markdown 복사 / .md 다운로드 — 노션, 옵시디언, 메일, 드라이브 어디에나 붙여넣기
• 글자수 · 단어수 · 줄 수 · 예상 읽기 시간 — 노트 분량을 한눈에
• 자막 언어 선택 — 수동 자막과 자동 자막 중 선택 (예: 한국어 / English)
• 한국어 · English UI, 다크 · 라이트 테마
• 서버 없이 100% 브라우저 로컬에서 동작 — 계정, 로그인, 트래킹 없음

■ 자막이 없거나 막혔을 때도
"스크립트 표시" 패널을 직접 열어 자막을 읽는 2차 경로가 있어, 캡션 요청이 막힌 영상에서도 노트를 만들 수 있습니다. 자막이 정말 없는 영상에는 안내 메시지를 보여 줍니다.

■ 무료로 전부 체험
복사 · 다운로드 · 타임스탬프 · AI 프롬프트 등 핵심 기능은 모두 무료입니다.
재생목록 일괄 내보내기, Notion/Obsidian 연동, 원클릭 AI 요약은 Pro 로드맵으로 준비 중이며, 현재 버전에서는 자리 표시만 보여 줍니다.

■ 개인정보
YT Note는 어떤 데이터도 수집하거나 전송하지 않습니다. 자막은 유튜브 페이지에서 사용자의 브라우저 안으로만 읽어옵니다.

■ 문의 / 버그 제보
tjdgml1000@gmail.com
```

**English**

```
Ever watched a YouTube video and thought "I should take notes on this later"?
YT Note turns the captions of the video you are watching into a clean Markdown note in one click.

WHAT IT DOES
• Timestamped notes — merges caption fragments into readable lines prefixed with [m:ss]
• AI summary prompt header — adds an instruction block you can paste straight into ChatGPT or Claude for key takeaways, timestamped insights and action items
• Copy Markdown / download .md — paste into Notion, Obsidian, email or Drive; files are named yt-note_<title>_<date>.md
• Character count, word count, line count and estimated reading time at a glance
• Caption language picker — choose between manual and auto-generated tracks
• Korean & English UI, dark & light theme
• Runs 100% locally in your browser — no account, no login, no tracking

WHEN CAPTIONS ARE BLOCKED
If caption requests are blocked, YT Note falls back to opening the "Show transcript" panel and reading it directly, then restores the panel. If a video truly has no captions, you get a clear message.

FREE TO TRY
Timestamps, prompt header, Copy Markdown and .md download are free. Batch playlist export, Notion/Obsidian export and one-click AI summaries are on the Pro roadmap and appear as placeholders in this build.

PRIVACY
YT Note collects and transmits nothing. Captions are read from the YouTube page into your browser only.

Contact / bug reports: tjdgml1000@gmail.com
```

### 7.4 카테고리 · 가격 제안

- 카테고리: **생산성(Productivity)** / 보조: 도구(Tools)
- 언어: 한국어(기본), English
- 가격 모델: **Freemium** (현재 무료 체험 빌드, Pro 압축 해제 불필요)
  - **$9 Lifetime** (1회 결제, 구독 없음, Best value)
  - **$3 / 월** (언제든 해지)
  - `config.js` → `pricing.plans` 와 동일한 값이며, 등록 시 가격 책정은 국내 유사 확장($3~5/월, $10~15 평생) 대비 낮은 진입가입니다.

### 7.5 스크린샷 포인트 (1280×800, 최대 5장) — `store/screenshots/`

| 순서 | 파일 | 전달 포인트 | 노출 요소 |
|---|---|---|---|
| 1 | `01-hero-ko-light.png` | **"유튜브 자막을 마크다운 노트로"** — 한눈에 가치 전달 | 타이틀·배지·기능 칩 4개·팝업 라이트(한국어) |
| 2 | `02-hero-en-dark.png` | 글로벌 사용자용 **영문 + 다크 테마** | English hero, 다크 팝업, 트랙 선택 UI |
| 3 | `03-prompt-ko-light.png` | **AI 요약 프롬프트** — ChatGPT·Claude에 바로 붙여넣기 | 프롬프트 헤더 블록이 보이는 미리보기 |
| 4 | `04-features-en-light.png` | **무료·로컬·Pro 로드맵** — 프라이버시 강조 | 기능 칩(수동/자동 자막, 패널 폴백, 다크/라이트, 한/영) |
| 5 | `05-options-ko-dark.png` | **옵션과 실시간 통계** — 타임스탬프 ON/OFF, 글자수·읽기 시간 | 다크 팝업, 통계 4종 |

- 부가 원본: `popup-ko-light.png`, `popup-en-dark.png` (800px @2x 팝업 단독 이미지)
- 프로모션 타일: `store/promo-tile-440x280.png` (440×280, 필수 아님·권장)
- 스토어 아이콘: `icons/icon128.png` (매니페스트와 동일)
- 재생성: `LD_LIBRARY_PATH=… python3 tools/screenshot_store.py` / `python3 tools/generate_icons.py`
  (스토어 스크린샷은 `?demo=1` 샘플 데이터로 렌더링하며 실제 영상·계정 정보가 포함되지 않습니다)

### 7.6 개인정보처리방침 초안 (Privacy Policy draft)

아래 내용을 GitHub Pages·Notion 등 공개 URL에 그대로 올려 스토어 "개인정보처리방침" 칸에 넣으면 됩니다.
문의 이메일은 `tjdgml1000@gmail.com`으로 반영되어 있습니다.

**한국어**

```
YT Note — 개인정보처리방침
최종 업데이트: 2026-12-30

1. 수집하는 개인정보
YT Note(이하 "확장 프로그램")는 개인정보를 수집하지 않습니다. 회원가입·로그인·분석 도구·광고·트래커가 없습니다.

2. 데이터 처리 위치
• 자막, 영상 제목, 채널명, 영상 길이, URL은 사용자가 연 YouTube 페이지에서 사용자의 브라우저 안으로만 읽어 처리됩니다.
• 처리 결과(마크다운 노트)는 사용자가 직접 복사하거나 .md 파일로 저장할 때만 사용자의 기기로 나갑니다.
• 개발자나 제3자의 서버로 전송·저장되는 데이터는 없습니다.

3. 기기에 저장되는 정보
• 팝업 UI 설정(언어, 테마, 타임스탬프/프롬프트 토글 상태)만 chrome.storage.local에 저장되며 외부로 전송되지 않습니다.

4. 제3자 제공 및 공유
없습니다. 확장 프로그램이 접속하는 외부 주소는 YouTube 자체의 자막 요청(https://*.youtube.com/api/timedtext)뿐입니다.

5. 권한 사용
• storage: UI 설정 저장
• activeTab: 현재 탭이 YouTube 영상 페이지인지 확인
• scripting: YouTube 페이지에서 자막 메타데이터 읽기 및 스크립트 주입
• *.youtube.com 호스트 권한: YouTube 페이지의 자막 읽기

6. 아동의 개인정보
확장 프로그램은 아동을 포함한 누구의 개인정보도 수집하지 않습니다.

7. 변경 사항
본 방침이 바뀌면 이 문서와 스토어 등록 정보를 통해 공지합니다.

8. 문의
tjdgml1000@gmail.com
```

**English**

```
YT Note — Privacy Policy
Last updated: 2026-12-30

1. Personal data we collect
YT Note (the "Extension") collects no personal data. There is no sign-up, no login, no analytics, no ads and no trackers.

2. Where data is processed
• Captions, video title, channel name, duration and URL are read from the YouTube page you opened and processed only inside your browser.
• The result (a Markdown note) leaves your device only when you choose to copy it or save it as a .md file.
• No data is sent to or stored on any server operated by the developer or a third party.

3. Data stored on your device
• Only UI preferences (language, theme, timestamp/prompt toggles) are stored in chrome.storage.local on your device. They are never transmitted.

4. Sharing
None. The only external endpoint the Extension contacts is YouTube's own caption endpoint (https://*.youtube.com/api/timedtext).

5. Permissions
• storage: save UI preferences
• activeTab: check that the current tab is a YouTube video page
• scripting: read caption metadata on the YouTube page and inject the content script
• *.youtube.com host permission: read captions on YouTube pages

6. Children's privacy
The Extension collects no personal data from anyone, including children.

7. Changes
Any change to this policy will be announced in this document and in the store listing.

8. Contact
[contact email]
```

### 7.7 제출 전 체크리스트

- [ ] 스토어 개발자 계정 등록비 $5 결제 (사용자 확인 후)
- [ ] 개인정보처리방침 URL 준비(위 초안을 GitHub Pages 등에 게시)
- [x] 문의 이메일 `tjdgml1000@gmail.com` 반영
- [ ] 스크린샷 5장 업로드 (`store/screenshots/01~05*.png`, 1280×800)
- [ ] 프로모션 타일 업로드 (`store/promo-tile-440x280.png`)
- [ ] 단일 목적(Single purpose): "YouTube 영상의 자막을 마크다운 노트로 추출·복사·저장"
- [ ] 원격 코드 사용: 아니오 (모든 코드가 패키지에 포함)
- [ ] 권한 사유 4건 입력 (7. 적용 표 참고)
- [ ] 가격/결제 연동은 Pro 출시 시 별도 (현재 무료 체험 빌드)

---

## 8. 테스트

```bash
cd chrome-extensions/01-yt-transcript-note

# 1) 문법 검증 (모든 JS)
for f in popup.js content.js background.js config.js demo.js lib/core.js lib/i18n.js; do node --check "$f"; done

# 2) 핵심 로직 + 패키지 무결성 (의존성 0, Node 18+)
node --test          # tests/*.test.js 자동 탐색

# 3) (선택) 실제 브라우저 E2E — Playwright chromium 필요
python3 tests/e2e_demo.py
python3 tests/e2e_content_fixture.py
```

### 최근 실행 결과 (2026-12-30)

| 스위트 | 대상 | 결과 |
|---|---|---|
| `node --check` | JS 7개 파일 | ✅ 전부 통과 |
| `node --test` → `tests/core.test.js` | 타임스탬프·병합·JSON3/XML 파서·captionTracks·pickTrack·extractJsObject·통계·읽기 시간·formatMarkdown·파일명·i18n·config·demo | ✅ 27/27 |
| `node --test` → `tests/package.test.js` | MV3 manifest·참조 파일·아이콘 PNG 크기·로케일 길이·popup.html 로컬 리소스만·node --check·비 YouTube URL 없음·스토어 자산 | ✅ 8/8 |
| `tests/e2e_demo.py` | 팝업 렌더, 토글 2종, 복사(클립보드), `.md` 다운로드(파일명·내용), 한/영, 테마, 자막 언어 전환, Pro 토스트 비차단, 오류 뷰, 콘솔 오류 0 | ✅ 41/41 |
| `tests/e2e_content_fixture.py` | content.js 5개 시나리오(track/fallback/dom/dom2/none) + 명시적 트랙 + popup 주입 데이터 | ✅ 58/58 |

> E2E 스크립트는 선택 사항입니다. 이 환경에서는 Playwright chromium 라이브러리가 `/workspace/tmp/chromelibs/usr/lib/x86_64-linux-gnu` 에 있어 `LD_LIBRARY_PATH` 를 지정해 실행했습니다.

---

## 9. 알려진 제한 · 유지보수 노트

- **유튜브 DOM/응답 구조는 예고 없이 바뀔 수 있습니다.** 1차 경로(`ytInitialPlayerResponse` → timedtext JSON3)가 막히면 2차 경로(DOM 자막 패널)가 받쳐 주도록 이중화되어 있고, 파서는 모두 예외를 삼키고 빈 결과로 폴백합니다.
  - DOM 셀렉터는 구형 `ytd-transcript-segment-renderer` 와 신형 `transcript-segment-view-model`(`ytw*` 클래스)을 모두 지원합니다.
- 자막 요청이 아주 오래 걸리거나 유튜브가 로그인·봇 확인을 요구하면 자막 패널 경로도 실패할 수 있습니다. 이때는 "자막을 찾을 수 없어요" 안내가 표시됩니다.
- 지원 페이지: `youtube.com/watch?v=…` (www / m / music.youtube.com). Shorts·`/live/`·`youtu.be` 단축 링크는 대상이 아닙니다.
- 매우 긴 영상의 자막 패널은 스크롤하며 지연 로딩되므로, 패널 경로는 수 초가 걸릴 수 있습니다(최대 약 8초 대기).
- 자막 병합은 문자 수 기준(타임스탬프 ON: 120자·간격 3초, OFF: 400자·간격 4초)으로, 언어별 문법을 따로 판단하지 않습니다.
- 예상 읽기 시간은 한국어/CJK 500자·분, 라틴 단어 230단어·분의 간이 모델입니다.
- `popup.html?demo=1` 은 샘플 데이터이며 유튜브에 접속하지 않습니다.

### 아이콘 재생성

```bash
python3 tools/generate_icons.py   # Pillow + numpy — icons/*.png, store/promo-tile-440x280.png, store/icon-512.png
```

디자인: 인디고→핑크 대각선 그라데이션 라운드 스퀘어 + 흰 노트 카드 + 빨간 재생 배지(1024px 마스터를 LANCZOS 로 128/48/16 축소).
