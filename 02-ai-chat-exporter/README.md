# ChatPack — ChatGPT · Claude · Gemini 대화 PDF/마크다운 내보내기 + 프롬프트 서랍

> Chrome Extension **Manifest V3** · 외부 서버/API **0개** · 100% 브라우저 로컬 처리

열려 있는 AI 대화(ChatGPT · Claude · Gemini)를 **표·코드블록·헤딩·리스트가 깨지지 않는 깔끔한 Markdown(`.md`)** 과 **인쇄용 HTML/PDF(`window.print()` 전용 뷰)** 로 내보내고, 자주 쓰는 프롬프트를 로컬 **프롬프트 서랍**에 보관해 원클릭으로 복사하거나 입력창에 바로 넣어 주는 확장입니다.

| 항목 | 내용 |
|---|---|
| 확장 이름 | ChatPack – AI Chat Exporter & Prompts (`manifest.json` v1.0.0) |
| 지원 사이트 | `chatgpt.com`, `chat.openai.com`, `claude.ai`, `gemini.google.com` |
| 권한 | `storage`, `activeTab`, `scripting` + 위 4개 호스트만 |
| 네트워크 통신 | **없음** (fetch/XHR/WebSocket/외부 이미지/외부 폰트 0건) |
| UI 언어 | 한국어 / English (팝업에서 즉시 토글) · 다크/라이트 테마 |
| 테스트 | 156개 단위·통합 테스트 전부 통과 (`node --test`) |

---

## 1. 기능

### ① 대화 내보내기
- **Markdown 복사** — 한 번에 클립보드로 (`# 제목` + 출처/플랫폼/시각/필터 메타 + `## 👤 나` / `## 🤖 ChatGPT` 역할 헤딩).
- **`.md` 저장** — `ChatPack_<대화제목>_<플랫폼>_<YYYYMMDD-HHmm>.md` 파일명으로 저장(경로·예약 문자 자동 제거).
- **PDF / 인쇄** — 새 탭에 **인쇄 전용 뷰**(`print.html`)를 열고 인쇄 대화상자를 자동 호출. 인쇄 대화상자에서 “PDF로 저장”을 고르면 A4로 깔끔하게 떨어지는 PDF가 됩니다.
  - `@page A4`, 표 머리글은 페이지마다 반복(`thead`), 행·표는 페이지 경계에서 쪼개지지 않음(`break-inside: avoid`), 코드블록은 자동 줄바꿈으로 잘리지 않음.
  - 화면 미리보기에서는 종이 시트 느낌 + “인쇄 / PDF로 저장” 버튼, 인쇄 시 도구막대는 자동 숨김.
- **역할 필터** — `전체` / `AI 답변만` / `질문만`. 필터 결과는 통계·복사·저장·인쇄에 모두 반영되고 `chrome.storage.local`에 기억됩니다.
- **통계** — 필터된 메시지 수와 내보낼 Markdown 글자 수.
- **다시 읽기(↻)** — 페이지가 다시 그려졌을 때 수동 재스캔.

### ② 변환 품질 (핵심)
`lib/converter.js`가 DOMParser로 DOM을 직접 순회하며 변환합니다. 정규식 치환이 아니라 **구조 기반 변환**이라 중첩 구조가 안 깨집니다.

| HTML | Markdown | 인쇄 HTML |
|---|---|---|
| `h1`–`h6` | `#`–`######` | 그대로 |
| `strong` / `em` / `del` | `**` / `*` / `~~` (공백은 마커 밖으로) | `<strong>` 등 |
| `code`(인라인) | 백틱 펜스 (내용에 백틱이 있으면 펜스 길이 자동 증가) | `<code>` |
| `pre` / `pre>code.language-x` | ```` ```lang ```` 펜스 — 들여쓰기·빈 줄·줄 끝 공백 보존, 내부에 ```` ``` ```` 가 있으면 4중 펜스 | `<pre class="cp-code" data-lang="x">` |
| ChatGPT `<pre>` 헤더의 언어명 | `python` → ```` ```python ```` (“Copy code”는 언어로 오인하지 않음) | `data-lang` |
| `ul` / `ol` / 중첩 리스트 | `- ` / `1. ` + 마커 폭만큼 들여쓰기, `start` 반영 | 그대로 |
| 체크박스 리스트 | `- [x]` / `- [ ]` | ☑ / ☐ |
| `table` (thead/tbody, align, colspan) | GFM 파이프 표, 정렬 `:---:`/`---:`/`---`, `\|` 이스케이프, 셀 내부 `<br>`, colspan 빈 칸 확장, 헤더 없는 표는 빈 헤더 합성 | `<table>` 구조 유지 + colspan/rowspan + 정렬 클래스 |
| `blockquote` (중첩 포함) | `> ` (빈 줄은 `>`) | `<blockquote>` |
| `a` | `[text](url)` (괄호 URL 인코딩, `javascript:` 링크는 텍스트만) | `href`는 http/https/mailto만 + `rel="noopener noreferrer"` |
| `img` | `[이미지: alt]` 자리표시자 | `[이미지: alt]` (원격 요청 0건) |
| KaTeX / MathML | `$tex$` / `$$\ntex\n$$` | `.cp-math` 스팬 (TeX 원문) |
| ChatGPT 사용자 버블 `.whitespace-pre-wrap` | 줄바꿈을 `\` 하드브레이크로 보존 | `.cp-prewrap` (`white-space: pre-wrap`) |
| `button`, `svg`, `script`, `sr-only`, `aria-hidden`, `data-testid=thinking*` | 제거 | 제거 |

- **텍스트 이스케이프**: 일반 텍스트의 `\ * _ ` [ ]` 와 태그로 보이는 `<`(`<div>` → `\<div>`)는 이스케이프, `1 < 2` 같은 비교는 그대로, 코드 블록/인라인 코드는 절대 건드리지 않음.
- **정리 단계**: 3줄 이상 빈 줄 → 1줄, 줄 끝 공백 제거(코드 블록은 보호 토큰으로 분리해 보존), 문서 끝 정확히 개행 1개.
- **인쇄 HTML 살균(sanitize)**: 페이지 HTML에서 화이트리스트 태그/속성만 새로 조립합니다. `on*` 이벤트 핸들러·`style`·`class`·`id`·`script`/`iframe`/`svg`/`button`은 결과물에 아예 들어가지 않습니다(테스트로 보증).

### ③ 프롬프트 서랍 (`chrome.storage.local`)
- 내장 **실용 프롬프트 5종**: 핵심 요약 · 표로 정리 · 쉬운 설명 · 실행 체크리스트 · 비판적 검토 (UI 언어를 따라 한국어↔English 자동 전환).
- 각 프롬프트: **복사**(원클릭 클립보드) / **입력**(현재 페이지 채팅 입력창에 바로 삽입) / **삭제**.
- **추가** 폼(제목 선택·내용 필수, 제목을 비우면 앞부분으로 자동 제목 생성).
- 기본 프롬프트를 지워도 **“기본 프롬프트 복원”** 으로 되살릴 수 있음.
- 입력창 삽입은 플랫폼별 에디터를 고려합니다:
  - ChatGPT: `#prompt-textarea` (ProseMirror contenteditable)
  - Claude: `[data-testid="chat-input"]` contenteditable
  - Gemini: `rich-textarea .ql-editor` (Quill)
  - 그 외: 화면에 보이는 `textarea` / contenteditable 로 폴백
  - 이미 초안이 있으면 지우지 않고 **줄바꿈 후 끝에 이어 붙입니다**. `execCommand('insertText')`가 안 먹는 에디터에는 DOM 텍스트 노드 삽입 + `InputEvent` 를 발생시키는 2단계 폴백.

### ④ UI
- 모던 **다크 / 라이트** 테마(첫 실행 시 시스템 설정 따름, 토글 시 저장).
- **한/영 토글** — 팝업 전체 문자열 + 내보내기 헤딩/라벨 + 내장 프롬프트 + 인쇄 뷰까지 전부 전환.
- 상태 배지(`ChatGPT 감지` / `대화 없음` / `지원 페이지 아님` / `연결 실패`), 토스트 피드백, 키보드 포커스 링, `prefers-reduced-motion` 대응.
- 외부 폰트·CDN·이미지 없음 (시스템 폰트 스택만 사용).

### ⑤ 100% 로컬 처리
- `manifest.json`에 `background` 서비스 워커 없음, 원격 코드 없음, `web_accessible_resources` 없음(웹 페이지에 노출되는 확장 리소스 0).
- 팝업·콘텐츠 스크립트·인쇄 뷰 어디에도 `fetch`/`XMLHttpRequest`/`WebSocket`/`sendBeacon` 호출이 없습니다(테스트 `manifest.test.js`가 소스 전체를 검사).
- 대화 내용은 **팝업 → `chrome.storage.session`(메모리, 브라우저 종료 시 소멸) → 인쇄 탭** 안에서만 이동합니다. 디스크에 남는 것은 사용자가 직접 저장한 `.md`/PDF와 `chrome.storage.local`의 프롬프트·설정뿐입니다.
- 인쇄 뷰는 `<meta name="referrer" content="no-referrer">`, 원격 이미지는 자리표시자로 대체, 링크는 클릭 전까지 요청을 만들지 않습니다.

---

## 2. 파일 구조

```
chrome-extensions/02-ai-chat-exporter/
├── manifest.json            # Manifest V3 (권한 최소화, content_scripts, _locales)
├── popup.html               # 팝업 마크업 (인라인 스크립트/핸들러 0)
├── popup.css                # 다크/라이트 테마 디자인 시스템
├── popup.js                 # 팝업 로직: i18n, 내보내기 파이프라인, 프롬프트 서랍
├── content.js               # 페이지 브리지: CHATPACK_PING / CHATPACK_INSERT_PROMPT
├── print.html               # 인쇄 전용 뷰 (도구막대 + #cp-root)
├── print.css                # A4 @page 인쇄 스타일 + 화면 미리보기 시트
├── print.js                 # storage.session 페이로드 렌더 + window.print() 자동 호출
├── lib/
│   ├── converter.js         # HTML→Markdown, HTML→살균 인쇄 HTML, buildMarkdown, buildPrintArticle
│   └── extract.js           # 플랫폼별 대화 추출(ChatGPT/Claude/Gemini) + 입력창 탐색
├── icons/
│   ├── icon16.png · icon48.png · icon128.png   # Pillow 생성 (스크립트로 재현 가능)
├── _locales/
│   ├── en/messages.json     # 확장 이름/설명 (영문)
│   └── ko/messages.json     # 확장 이름/설명 (국문)
├── scripts/
│   └── make_icons.py        # 아이콘 생성 스크립트 (512 master → LANCZOS 128/48/16)
├── tests/
│   ├── converter.test.js    # HTML→Markdown 50건
│   ├── print.test.js        # 인쇄 HTML 살균 16건
│   ├── assemble.test.js     # buildMarkdown/buildPrintArticle/파일명 24건
│   ├── extract.test.js      # 3개 플랫폼 DOM 픽스처 추출 20건
│   ├── content.test.js      # 브리지 메시지·입력창 삽입 11건
│   ├── popup.test.js        # 팝업 UI E2E (jsdom + chrome.mock) 22건
│   ├── printview.test.js    # 인쇄 뷰 4건
│   └── manifest.test.js     # 매니페스트·아이콘·네트워크 0건 검증 9건
├── package.json             # scripts: check / test / verify / icons (devDependency: jsdom)
├── README.md                # 이 문서
└── PRIVACY.md               # 개인정보처리방침 초안 (EN + KO)
```

> `package.json`의 `jsdom`은 **테스트 전용** devDependency입니다. 확장 런타임에는 의존성·번들러가 전혀 없습니다.

---

## 3. 크롬에 로드하는 방법 (개발자 모드)

1. Chrome(또는 Edge/웨일 등 Chromium 계열) 주소창에 `chrome://extensions` 입력 → Enter.
2. 오른쪽 위 **개발자 모드** 스위치를 켭니다.
3. 왼쪽 위 **압축해제된 확장 프로그램을 로드합니다** 버튼 클릭.
4. 폴더 선택 창에서 이 폴더(`chrome-extensions/02-ai-chat-exporter`, `manifest.json`이 있는 폴더)를 선택합니다.
5. 툴바의 퍼즐(확장 프로그램) 아이콘 → **ChatPack** 고정(핀) → 대화 중인 `chatgpt.com` / `claude.ai` / `gemini.google.com` 탭에서 아이콘을 클릭합니다.
6. 코드를 수정했을 때는 `chrome://extensions`의 ChatPack 카드에서 **새로고침(↻)** 을 누르고, 열려 있던 AI 탭도 한 번 새로고침하면 됩니다.
   - 확장 설치 전부터 열려 있던 탭에서는 팝업이 자동으로 `lib/extract.js`·`content.js`를 주입(`chrome.scripting`)한 뒤 다시 시도합니다.

**요구 사항**: Chrome 102+ (Manifest V3 `storage.session`, `scripting`). 데스크톱 Chrome 기준입니다.

---

## 4. 사용법

| 하고 싶은 것 | 방법 |
|---|---|
| Markdown만 복사 | 팝업 → **Markdown 복사** (클립보드에 바로) |
| `.md` 파일 저장 | **.md 저장** → 다운로드 폴더에 `ChatPack_….md` |
| PDF 만들기 | **PDF / 인쇄** → 새 탭 인쇄 미리보기 → 인쇄 대화상자에서 **대상: PDF로 저장** |
| AI 답변만 뽑기 | **역할 필터 → AI 답변만** (통계·복사·저장·인쇄 모두 반영) |
| 프롬프트 쓰기 | 프롬프트 카드의 **복사**(클립보드) 또는 **입력**(채팅 입력창에 삽입 후 Enter) |
| 프롬프트 추가 | **+ 추가** → 제목(선택)·내용 → **저장** |
| 한국어/English | 우측 상단 `EN` / `한` 버튼 |
| 다크/라이트 | 우측 상단 해/달 버튼 |

---

## 5. 사이트별 추출 방식과 유지보수

사이트 DOM은 자주 바뀌므로 셀렉터를 `lib/extract.js` 상단의 플랫폼 정의 근처에 모아 두었습니다. 대화가 안 잡히면 먼저 그 셀렉터를 최신 DOM에 맞춰 고치면 됩니다.

| 사이트 | 사용자 메시지 | AI 메시지 | 제목 |
|---|---|---|---|
| ChatGPT (`chatgpt.com`, `chat.openai.com`) | `[data-message-author-role="user"]` 안의 `.whitespace-pre-wrap` | `[data-message-author-role="assistant"]` 안의 `.markdown` | `document.title` 에서 `- ChatGPT` 제거 → 없으면 사이드바의 활성 `/c/…` 링크 |
| Claude (`claude.ai`) | `[data-testid="user-message"]` | `[data-testid="assistant-message"]`, `.font-claude-response`, `.font-claude-message` 중 가장 바깥쪽 → 내부 `.standard-markdown`/`.markdown` | `document.title` 에서 `- Claude` 제거 → 없으면 활성 `/chat/…` 링크 |
| Gemini (`gemini.google.com`) | `user-query` (`.query-text`) | `model-response` 안의 `message-content .markdown` | `document.title` 에서 `- Gemini` 제거 → 없으면 `.conversation-title` |

- 후보 셀렉터가 겹칠 때는 **가장 바깥쪽 요소만** 채택해 중복 추출을 막습니다.
- `aria-hidden="true"`, `hidden`, 화면에서 안 보이는 요소(레이아웃 계산 결과 0)는 건너뜁니다. `data-message-author-role="tool"` 같은 도구/시스템 턴도 제외합니다.
- Claude의 thinking 블록(`data-testid="thinking-block"`)은 `.standard-markdown`만 취해 자동 제외됩니다.
- 알려진 한계: 아주 긴 대화에서 사이트가 가상 스크롤로 DOM을 언마운트하면 화면에 있는 턴만 잡힙니다(스크롤해서 위로 올린 뒤 다시 읽기 ↻). 수식은 TeX 원문 그대로 남습니다(렌더링은 Markdown 뷰어의 몫).

---

## 6. 테스트 & 검증

```bash
# 1) 문법 검사 (요구: node --check)
npm run check
#   = node --check popup.js && node --check content.js && node --check print.js
#     && node --check lib/converter.js && node --check lib/extract.js

# 2) 전체 테스트 (156건)
npm install        # jsdom (테스트 전용)
npm test           # node --test "tests/*.test.js"

# 3) 아이콘 재생성 (Pillow)
npm run icons      # python3 scripts/make_icons.py
```

**실행 결과 (2026-12-30, Node v22.12.0)**

```
syntax OK: popup.js
syntax OK: content.js
syntax OK: print.js
syntax OK: lib/converter.js
syntax OK: lib/extract.js
# tests 156 / pass 156 / fail 0
  converter.test.js    50  (헤딩·리스트·중첩 리스트·태스크·코드펜스·표·정렬·colspan·이스케이프·KaTeX·pre-wrap·복합 문서)
  print.test.js        16  (script/on*/javascript:/img 제거, pre 살균, 표 구조, KaTeX, 체크박스, 원격 리소스 0)
  assemble.test.js     24  (buildMarkdown 필터·영/한 라벨·파일명·날짜·code language 감지)
  extract.test.js      20  (ChatGPT/Claude/Gemini 픽스처, 숨김·tool 제외, 입력창 탐색)
  content.test.js      11  (PING 라우팅, execCommand/폴백 삽입, textarea, Claude/Gemini 입력창)
  popup.test.js        22  (감지 상태·필터·복사·다운로드·인쇄 페이로드·프롬프트 CRUD·언어·테마·재스캔·주입 폴백)
  printview.test.js     4  (인쇄 뷰 자동 window.print, 빈 상태, 마크업 삽입)
  manifest.test.js      9  (MV3, 아이콘 PNG 크기, 권한, locale 길이 제한, http(s) URL·네트워크 API 0건)
```

**추가 실제 브라우저 검증 (헤드리스 Chromium, 개발용 스크립트)**

- 팝업 라이트/다크/English/필터/추가폼 렌더링 스크린샷 확인 — 콘솔·페이지 오류 0.
- 인쇄 뷰: 자동 `window.print()` 1회 호출, A4 PDF 2페이지 생성(표 머리글·코드블록·한글 줄바꿈 정상), 페이지 이미지 확인.
- 렌더링 중 **외부 네트워크 요청 0건** (`page.on("request")` 로그가 빈 배열).

---

## 7. Chrome Web Store 등록 자료

### 7.1 기본 정보
- **카테고리**: 생산성 (Productivity) · **언어**: 한국어, English · **개발자**: (등록자명 입력)
- **단일 목적(Single purpose)**: “열려 있는 AI 대화(ChatGPT·Claude·Gemini)를 사용자의 요청에 따라 Markdown/인쇄용 PDF로 내보내고, 사용자가 저장한 프롬프트를 채팅 입력창에 제공하는 것.”
- **원격 코드 사용 여부**: 아니오(No, I am not using remote code). 모든 코드가 패키지에 포함.
- **데이터 수집**: 수집 없음(No user data collected). “개발자는 사용자 데이터를 판매·전송하지 않으며, 수집하지 않습니다.”
- **Privacy policy URL**: `PRIVACY.md`를 GitHub Pages·Notion 등 공개 URL에 올린 뒤 그 주소를 입력 (아래 초안 그대로 사용 가능).

### 7.2 제목 (45자 제한)
| 언어 | 제목 | 글자 수 |
|---|---|---|
| English | `ChatPack – AI Chat Exporter & Prompts` | 37 |
| 한국어 | `ChatPack – AI 대화 내보내기 & 프롬프트` | 28 |

### 7.3 요약 설명 (132자 제한)
| 언어 | 요약 |
|---|---|
| English | `Export ChatGPT, Claude & Gemini chats to clean Markdown or print-ready PDF. Local prompt drawer. 100% private.` (110자) |
| 한국어 | `ChatGPT·Claude·Gemini 대화를 깨끗한 Markdown이나 인쇄용 PDF로 내보내고, 자주 쓰는 프롬프트를 보관하세요. 100% 로컬.` (83자) |

### 7.4 상세 설명 — English

```
ChatPack turns any ChatGPT, Claude or Gemini conversation into a clean file you can keep, share or paste anywhere — without sending a single byte to a server.

WHY CHATPACK
• Formatting that survives — headings, nested lists, task lists, tables (alignment, spanning cells), fenced code blocks with language detection and inline math are converted structurally, not with regex hacks.
• Two ways out — copy rich Markdown to the clipboard in one click, download a .md file, or open a print-ready view and “Save as PDF” (A4, repeating table headers, rows that never split across pages, wrapped code blocks).
• Role filter — export everything, only the AI answers, or only your questions.
• Prompt drawer — keep the prompts you use every day. One click copies a prompt, another drops it straight into the chat input box. Five practical prompts are built in (summary, table, plain-language explanation, action checklist, critical review) and you can add, delete or restore them.
• Korean & English UI, dark & light theme, keyboard-friendly.

PRIVACY BY DESIGN
• Zero network requests. The extension has no background server, no analytics, no external fonts or images, no remote code.
• Your conversation is read from the tab you are looking at, converted inside that popup, and handed to the file or print view you asked for.
• Images in answers are replaced with a text placeholder so the print view never fetches remote content.
• Prompts and settings live in Chrome’s local storage on your device only.

HOW TO USE
1. Open a conversation on chatgpt.com, claude.ai or gemini.google.com.
2. Click the ChatPack icon.
3. Choose a role filter, then Copy Markdown, Save .md or PDF / Print.
4. Use the prompt drawer to copy or insert a saved prompt.

PERMISSIONS, EXPLAINED
• storage — save your prompts, language and theme locally.
• activeTab — read the conversation from the tab where you clicked the extension.
• scripting — re-attach the extractor if the page was open before the extension was installed.
• Host access to chatgpt.com, chat.openai.com, claude.ai, gemini.google.com — only these four sites.

Version 1.0 · 100% local · Free
```

### 7.5 상세 설명 — 한국어

```
ChatPack은 열려 있는 ChatGPT · Claude · Gemini 대화를 서버로 아무것도 보내지 않고, 어디에나 붙여 넣을 수 있는 깔끔한 파일로 만들어 줍니다.

ChatPack이 다른 이유
• 깨지지 않는 서식 — 헤딩, 중첩 리스트, 체크박스, 표(정렬·셀 병합), 언어가 붙는 코드 블록, 인라인 수식까지 정규식이 아닌 구조 기반으로 변환합니다.
• 세 가지 내보내기 — 원클릭 Markdown 복사, .md 파일 저장, 그리고 인쇄 전용 뷰에서 “PDF로 저장”(A4 · 페이지마다 반복되는 표 머리글 · 페이지 경계에서 쪼개지지 않는 행 · 자동 줄바꿈 코드 블록).
• 역할 필터 — 전체 / AI 답변만 / 질문만 골라서 내보내기.
• 프롬프트 서랍 — 자주 쓰는 프롬프트를 보관하고, 클릭 한 번으로 복사하거나 채팅 입력창에 바로 넣습니다. 실용 프롬프트 5종(핵심 요약 · 표로 정리 · 쉬운 설명 · 실행 체크리스트 · 비판적 검토)이 기본 제공되며 추가·삭제·복원이 가능합니다.
• 한국어 / English UI, 다크 · 라이트 테마.

개인정보 보호
• 외부 네트워크 요청 0건. 백그라운드 서버, 분석 도구, 외부 폰트·이미지, 원격 코드가 없습니다.
• 대화는 보고 있는 탭에서 읽어 팝업 안에서 변환되고, 사용자가 요청한 파일 또는 인쇄 뷰로만 전달됩니다.
• 답변 속 이미지는 텍스트 자리표시자로 바꿔 인쇄 뷰가 원격 콘텐츠를 불러오지 않습니다.
• 프롬프트와 설정은 사용자 기기의 Chrome 로컬 저장소에만 보관됩니다.

사용 방법
1. chatgpt.com · claude.ai · gemini.google.com 에서 대화를 엽니다.
2. ChatPack 아이콘을 클릭합니다.
3. 역할 필터를 고른 뒤 Markdown 복사 · .md 저장 · PDF / 인쇄 중 하나를 누릅니다.
4. 프롬프트 서랍에서 저장한 프롬프트를 복사하거나 입력창에 넣습니다.

권한 안내
• storage — 프롬프트·언어·테마를 로컬에 저장.
• activeTab — 확장을 클릭한 탭에서만 대화를 읽음.
• scripting — 확장 설치 전에 열려 있던 페이지에 추출기를 다시 붙임.
• chatgpt.com · chat.openai.com · claude.ai · gemini.google.com 호스트 접근 — 이 4개 사이트만.

버전 1.0 · 100% 로컬 · 무료
```

### 7.6 키워드 (ASO·검색용, 설명문에 자연스럽게 포함하거나 스토어 메타에 활용)
- **EN**: chatgpt export, chatgpt to markdown, chatgpt to pdf, save chatgpt conversation, claude export, claude to markdown, gemini export, ai chat exporter, chat to markdown, chat to pdf, prompt manager, prompt library, prompt drawer, copy chatgpt answer, print chatgpt, productivity
- **KO**: 챗지피티 내보내기, 챗GPT 마크다운, 챗GPT PDF, 대화 저장, 클로드 내보내기, 제미나이 내보내기, AI 대화 내보내기, 프롬프트 관리, 프롬프트 서랍, 프롬프트 모음, 마크다운 변환, 인쇄용 대화

### 7.7 스크린샷 · 프로모션 타일 계획
- 스토어 스크린샷 1280×800 (최소 1장, 권장 5장):
  1. **내보내기 메인(다크)** — “ChatGPT 감지 · 메시지 4개” 상태 + 역할 필터 + 3버튼. 캡션: “열려 있는 AI 대화를 클릭 한 번에”.
  2. **프롬프트 서랍** — 5개 프리셋과 복사/입력 버튼. 캡션: “자주 쓰는 프롬프트, 복사 말고 입력창에 바로”.
  3. **인쇄 미리보기** — 표·코드블록·헤딩이 살아 있는 결과 페이지. 캡션: “표·코드블록 안 깨지는 PDF”.
  4. **필터 · 결과** — AI 답변만 필터 + 결과 Markdown 일부. 캡션: “AI 답변만 골라서 내보내기”.
  5. **라이트/English** — 밝은 테마와 English UI. 캡션: “Dark & Light · 한국어 & English”.
- 프로모션 타일: 440×280(소형)·920×680(대형)·1400×560(마퀴) — 아이콘 + “ChatPack” + “AI chats → clean Markdown & PDF”.
- 제작 팁: 실제 팝업(392px)을 2배 스케일로 캡처해 1280×800 흰/어두운 배경에 배치. 브라우저 UI 위에 확장을 띄운 목업 사용 시 “실제 동작 화면임”을 유지.

### 7.8 권한 사유 (심사 제출 시 각 권한별 입력란)
| 권한 | 제출문(EN) |
|---|---|
| `storage` | Saves the user's prompt drawer entries, language and theme locally via chrome.storage.local. Nothing is synced or transmitted. |
| `activeTab` | Reads the conversation from the single tab the user is viewing when they click the ChatPack icon. |
| `scripting` | Injects the local extractor script into an already-open AI chat tab when the content script is not yet attached (e.g. page opened before install). |
| Host permission `chatgpt.com`, `chat.openai.com`, `claude.ai`, `gemini.google.com` | Runs the read-only conversation extractor and prompt-insert helper on these four AI chat sites only. |

---

## 8. 추천 수익 모델 (Free + Pro $9 Lifetime)

이 폴더의 빌드는 **모든 기능이 열려 있는 무료 버전(1.0.0)** 입니다. 결제 연동은 스토어 승인 후에 붙이는 것을 전제로 한 가이드입니다(현재 코드에는 결제 코드·외부 요청이 전혀 없음).

### 8.1 가격표 제안
| 플랜 | 가격 | 포함 |
|---|---|---|
| **Free** | $0 | 대화 Markdown 복사 / `.md` 저장 / PDF·인쇄, 역할 필터, 내장 프롬프트 5종, 프롬프트 최대 10개 |
| **Pro (Lifetime)** | **$9** (런칭 $5–$7 한시 할인 가능) | 프롬프트 무제한 + 여러 세트(폴더), 프롬프트 가져오기/내보내기(JSON), DOCX·HTML 저장, 대화 여러 개 일괄 내보내기, 내보내기 템플릿(헤딩·메타데이터 커스터마이즈), Pro 전용 프롬프트 팩 |
| 대안: 월 구독 | $2.49/월 또는 $19/년 | 업데이트·새 프롬프트 팩 지속 제공 시 |

- 가격 심리: 도구 1개에 $9 1회 결제는 “커피 한 잔” 가격대로 충동 구매가 많은 AI 도구 카테고리의 일반대입니다. $3/월 구독은 해지 마찰이 있어 리뷰가 짜지지만, Lifetime $9는 리뷰가 좋습니다. **Free → Pro 경계는 “프롬프트 개수/세트 + 내보내기 형식”** 처럼 사용자가 쉽게 이해하는 곳에 두세요.

### 8.2 ExtensionPay 연동 가이드 (권장: 코드 변경 최소)
ExtensionPay는 Chrome/Edge/Firefox 확장용 결제 대행으로, Stripe 계정으로 등록하면 `extensionpay.com` 페이지에서 결제·라이선스 검증을 처리해 줍니다. 수수료는 무료 플랜 기준 약 5%.

1. https://extensionpay.com 가입 → 대시보드에서 **New Extension** → ID `chatpack` (소문자) 생성 → 가격 설정($9 one-time “Lifetime”).
2. `extpay.js` 내려받기: https://github.com/Glench/ExtPay → `extensionpay/extpay.js`(또는 `npm i extpay` 빌드 산출물)를 이 폴더 루트에 `extpay.js` 로 복사.
3. `manifest.json`에 추가:
   ```jsonc
   {
     "background": { "service_worker": "background.js" },
     "permissions": ["storage", "activeTab", "scripting"],
     "host_permissions": [
       "https://chatgpt.com/*", "https://chat.openai.com/*",
       "https://claude.ai/*", "https://gemini.google.com/*",
       "https://extensionpay.com/*"
     ]
   }
   ```
   > 주의: `host_permissions`에 `extensionpay.com`을 추가하면 개인정보 문구에 “결제·라이선스 확인을 위해 extensionpay.com과만 통신”을 명시해야 합니다. 무료 빌드에는 넣지 마세요.
4. `background.js` (클래식 service worker — `"type": "module"` 로 두지 않음):
   ```js
   importScripts('extpay.js');
   const extpay = ExtPay('chatpack');
   extpay.startBackground();
   ```
5. `popup.html`에 `<script src="extpay.js"></script>` 추가 후 `popup.js`에서:
   ```js
   const extpay = (typeof ExtPay === 'function') ? ExtPay('chatpack') : null;

   async function refreshProState() {
     if (!extpay) return;                  // 무료 빌드/미연동 상태
     try {
       const user = await extpay.getUser();
       state.pro = !!user.paid;
     } catch (e) { state.pro = false; }
     renderProUi();
   }

   document.getElementById('btn-upgrade').addEventListener('click', () => {
     if (extpay) extpay.openPaymentPage();
   });
   refreshProState();
   ```
6. 무료/유료 경계 구현 예시(이 빌드에서 바꿀 곳):
   ```js
   const FREE_PROMPT_LIMIT = 10;
   function handleAddPrompt() {
     if (!state.pro && state.prompts.length >= FREE_PROMPT_LIMIT) {
       showUpgradeCard(); return;
     }
     // …기존 저장 로직
   }
   ```
7. 테스트: ExtensionPay 대시보드의 **Test mode** 체크박스로 테스트 결제 → `extpay.getUser()`가 `paid: true` 반환하는지 확인 후 프로덕션 모드 전환.

### 8.3 대안: Lemon Squeezy / Gumroad 라이선스 키
1. Lemon Squeezy에서 상품(One-time, $9) 생성 → Checkout URL 받기.
2. `popup.html`의 Pro 카드에 “구매” 버튼 → `chrome.tabs.create({ url: CHECKOUT_URL + '?checkout[email]=…' })`.
3. 구매 완료 메일로 받은 라이선스 키를 사용자가 팝업에 입력 → **License API**로 활성화 확인:
   ```
   POST https://api.lemonsqueezy.com/v1/licenses/activate
   { "license_key": "<키>", "instance_name": "chatpack-chrome" }
   ```
   응답의 `instance.id`를 `chrome.storage.local`에 저장 → 이후 오프라인에서도 Pro 유지(주기적으로 validate).
4. 주의: 라이선스 API 호출이 생기므로 (a) 그 시점의 프라이버시 문구에 “라이선스 활성화 시에만 Lemon Squeezy API와 통신” 명시, (b) 무료 기능은 네트워크 없이 계속 동작, (c) CSP에 외부 API 호출은 service worker에서만 수행.
5. Gumroad는 “Generate license key” 옵션 + Verify API(`POST https://api.gumroad.com/v2/licenses/verify`)로 같은 패턴.

### 8.4 수익화 시 지켜야 할 선
- **결제 전후로 100% 로컬 원칙을 깨지 말 것** — 대화 내용은 절대 서버로 보내지 않으며, 결제 검증에는 이메일·라이선스 키만 오갑니다.
- 가격·환불 정책(ExtensionPay는 대시보드에서 환불 처리)·문의 이메일을 스토어 페이지에 명시.
- 이미 무료로 열어 둔 기능을 나중에 잠그는 일은 리뷰 평점에 치명적이므로, Pro는 **처음부터 추가 기능**에만 두세요.

---

## 9. 개인정보처리방침 초안

> 전체 문서는 같은 폴더의 **`PRIVACY.md`** 에 영문·국문으로 정리되어 있습니다. 스토어 “Privacy policy URL”에는 그 파일을 공개 호스팅한 주소를 넣으세요. 요약:
>
> - 수집하는 개인정보: **없음**
> - 기기 밖으로 나가는 데이터: **없음** (대화 내용, 프롬프트, 설정 모두 로컬)
> - 저장되는 데이터: 프롬프트·언어·테마 (`chrome.storage.local`), 인쇄용 임시 페이로드 (`chrome.storage.session`, 브라우저 종료 시 삭제)
> - 제3자 제공/판매: 없음 · 광고/분석: 없음
> - 권한: `storage`, `activeTab`, `scripting` + 4개 AI 사이트 호스트만
> - 삭제: 확장 제거 시 로컬 데이터 전부 삭제
> - 문의: (이메일 입력)

---

## 10. 알려진 한계 · 로드맵

- 세 사이트의 DOM 개편 시 `lib/extract.js` 셀렉터 업데이트가 필요할 수 있습니다(현재 셀렉터는 2026년 말 기준 알려진 마크업 패턴 + 다중 폴백).
- 가상 스크롤로 오래된 턴이 DOM에서 빠지는 대화는 화면에 있는 턴만 추출됩니다.
- 수식은 TeX 원문으로 유지되며 인쇄 뷰에서 수식 조판은 하지 않습니다.
- 이미지는 자리표시자로 대체됩니다(외부 요청 0건 유지 목적).
- Pro 후보: DOCX 저장, 대화 여러 개 일괄 내보내기, 프롬프트 세트/가져오기, 템플릿 커스터마이즈, Obsidian/Notion용 프론트매터 옵션.

## 11. 변경 기록

- **1.0.0** (2026-12-30) — 최초 완성본: ChatGPT·Claude·Gemini 추출, Markdown/PDF 내보내기, 역할 필터, 프롬프트 서랍(프리셋 5종), 한/영, 다크/라이트, 테스트 156건.
