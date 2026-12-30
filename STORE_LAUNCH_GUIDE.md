# Chrome Web Store 출시 가이드 — YT Note · ChatPack · UnitPrice

> **이 파일 하나로 3개 확장을 개발자 콘솔에 복붙·드래그만으로 출시할 수 있습니다.**
> 범위: 로컬 파일(가이드 · 스토어 이미지 · 개인정보처리방침 문서)만 준비했습니다. 외부 업로드 · 개발자 등록 결제 · 계정 가입 · 제출은 하지 않았습니다.
> 기준일 2026-12-30 · 패키지 버전 1.0.0 (Manifest V3)

---

## 0. 한눈에 보기

| 추천 순서 | 확장 | 업로드 ZIP | 스토어 자산 폴더 | 스크린샷(1280×800) | 타일(440×280) | 카테고리 | 언어 | 가격 |
|:--:|---|---|---|---|---|---|---|---|
| 1 | **ChatPack** (02-ai-chat-exporter) | `chrome-extensions/dist/chatpack-v1.0.0.zip` | `chrome-extensions/02-ai-chat-exporter/store/` | 3장 | `promo-tile-440x280.png` | 생산성 (Productivity) | 한국어 · English | 무료 |
| 2 | **YT Note** (01-yt-transcript-note) | `chrome-extensions/dist/yt-note-v1.0.0.zip` | `chrome-extensions/01-yt-transcript-note/store/` | 5장 (+팝업 원본 2장) | `promo-tile-440x280.png` | 생산성 (Productivity) | 한국어(기본) · English | 무료 (Pro 로드맵) |
| 3 | **UnitPrice** (03-unit-price-badge) | `chrome-extensions/dist/unitprice-v1.0.0.zip` | `chrome-extensions/03-unit-price-badge/store/` | 3장 | `promo-tile-440x280.png` | 쇼핑 (Shopping) | 한국어 · English (설명 병기) | 무료 (제휴/Pro 로드맵) |

- ZIP 3종은 각 확장 폴더의 런타임 파일만 담긴 패키징 완료본입니다. ZIP 안의 모든 파일이 폴더의 같은 파일과 바이트 단위로 동일(해시 일치)하며, 테스트·스토어 자산(`store/`)·README·도구 스크립트(`tools/`, `scripts/`)는 들어 있지 않습니다.
- 스토어 아이콘(128×128)은 ZIP 안의 `icons/icon128.png`를 콘솔이 자동으로 사용합니다(별도 업로드 없음). `store/icon-512.png`는 홍보·보관용 512 마스터입니다.
- 개인정보처리방침 원문: `01-yt-transcript-note/PRIVACY.md`, `02-ai-chat-exporter/PRIVACY.md`, `03-unit-price-badge/PRIVACY.md` (영문 + 국문).

---

## 1. 출시 순서 추천

1. **ChatPack** — 외부 요청 0건의 순수 로컬 빌드라 심사에서 설명할 것이 가장 적고, 같은 3권한(`storage`·`activeTab`·`scripting`)의 “권한 사유” 문안을 콘솔에서 먼저 검증해 두면 나머지 두 확장에서 그대로 재사용할 수 있습니다.
2. **YT Note** — ChatPack과 완전히 같은 권한 3종에 유튜브 호스트 1개(`*://*.youtube.com/*`)만 더한 구조라 사유 문안을 그대로 씁니다. 영문 이름도 44자로 정리해 ZIP을 재패키징했으므로(2026-12-30) 그대로 업로드하면 됩니다.
3. **UnitPrice** — 콘텐츠 스크립트가 4개 쇼핑몰 DOM을 상시 읽는 구조(호스트 접근 사유 4건 + `host_permissions` 없이 content_scripts matches만으로 요청)라 심사 설명이 가장 무겁고, 제휴 링크·Pro 결제 로드맵이 있으므로 **현재 무료 빌드(외부 요청 0)를 먼저 승인받은 뒤** 다음 버전에서 확장하는 편이 안전합니다.

> 하나만 먼저 낸다면 **ChatPack**을 권장합니다.

---

## 2. 공통 사전 준비 (한 번만 하면 됨)

### 2-1. 개발자 계정

1. <https://chrome.google.com/webstore/devconsole> 접속 → Google 계정 로그인.
2. 개발자 계정 등록: **1회 $5 등록비** 결제(본인 결제 — 이 작업에서는 진행하지 않음). 계정 2단계 인증과 연락처 이메일 인증이 필요합니다.
3. Publisher(게시자) 이름·연락처 이메일을 실제 값으로 확인합니다.

### 2-2. 개인정보처리방침 공개 URL 만들기 (GitHub Pages 권장)

Chrome Web Store는 3개 확장 모두 **로그인 없이 열리는 공개 URL**의 개인정보처리방침을 요구합니다.

**준비할 파일 (3개, 이미 영문+국문 원문 포함):**

| 확장 | 파일 | 게시용 파일명 예시 | 치환한 문의 이메일 자리표시자 |
|---|---|---|---|
| ChatPack | `chrome-extensions/02-ai-chat-exporter/PRIVACY.md` | `chatpack.md` | 3곳 |
| YT Note | `chrome-extensions/01-yt-transcript-note/PRIVACY.md` | `yt-note.md` | 3곳 |
| UnitPrice | `chrome-extensions/03-unit-price-badge/PRIVACY.md` | `unitprice.md` | 3곳 |

> ✅ **치환 완료 (2026-12-30):** 세 파일의 문의 이메일 총 **9곳**은 확정된 `tjdgml1000@gmail.com`으로 치환했습니다. 세 파일 모두 `Effective date 2026-12-30`이 적혀 있으니 게시일이 다르면 함께 고칩니다.

> ✅ **바로 올릴 수 있는 HTML 정적 사이트 (치환 완료, 2026-12-30):** 모바일 대응 HTML 4개(`index.html`, `chatpack.html`, `yt-note.html`, `unitprice.html`)의 문의 이메일은 `tjdgml1000@gmail.com`으로 치환 완료했습니다. GitHub 저장소 `tjdgml1000/chrome-extensions` 루트에 배치했으므로 GitHub Pages(`Branch: main` / `/ (root)`)를 켜면 `https://tjdgml1000.github.io/chrome-extensions/`(허브) · `/chatpack.html` · `/yt-note.html` · `/unitprice.html`로 열립니다.

**GitHub Pages 단계 (약 5분):**

1. <https://github.com/new> → Repository name `chrome-store-privacy` → **Public** → Create repository.
2. 저장소 화면 **Add file → Upload files** → 위 3개 파일을 `chatpack.md`, `yt-note.md`, `unitprice.md` 이름으로 업로드 → **Commit changes**.
3. 저장소 **Settings → Pages** → Build and deployment: **Source = Deploy from a branch**, **Branch = `main` / `/ (root)`** → **Save**.
4. 1~2분 뒤 아래 형태의 주소가 열립니다 (GitHub Pages가 `.md`를 HTML로 렌더링):
   - `https://<GitHub아이디>.github.io/chrome-store-privacy/chatpack.html`
   - `https://<GitHub아이디>.github.io/chrome-store-privacy/yt-note.html`
   - `https://<GitHub아이디>.github.io/chrome-store-privacy/unitprice.html`
   - 예) 사용자 GitHub 아이디가 `tjdgml1000`이면 → `https://tjdgml1000.github.io/chrome-store-privacy/chatpack.html`
   - `.html` 없이 `/chatpack` 만 써도 동작합니다.
5. **시크릿 창(로그아웃 상태)** 에서 3개 URL이 모두 열리는지 확인 → 각 확장의 콘솔 **Privacy → Privacy policy URL**에 해당 주소를 붙여넣습니다.

**대안 (GitHub Pages를 쓰지 않을 때):**

- **Notion**: 각 방침을 페이지로 만들고 `Share → Publish to web` → 공개 링크를 URL로 사용.
- **Google Sites / Google Docs**: 게시 → 웹에 게시 → 링크 사용.
- **GitHub Gist**: Public gist 생성 후 각 파일의 `Raw` 주소 사용(브라우저에서 텍스트로 열림).
- ❌ 금지되는 형태: 로그인해야 보이는 링크, 단축 링크·만료 링크, JavaScript로 리다이렉트되는 링크, 404.

### 2-3. 이미지 사양 (3종 공통)

| 자산 | 요구 규격 | 비고 |
|---|---|---|
| 스토어 아이콘 | 128×128 PNG | ZIP의 `icons/icon128.png` 자동 사용 |
| 스크린샷 | **1280×800** PNG, 1~5장 | 아래 각 확장 시트의 경로를 순서대로 드래그 |
| 작은 프로모션 타일 | **440×280** PNG | `store/promo-tile-440x280.png` |
| 마퀴 타일 | 1400×560 | 선택 항목 — 이번 작업 범위에서 미제작 |
| YouTube 영상 | 선택 | 미제작 |

### 2-4. 콘솔 입력 순서 (모든 확장 공통)

1. Developer Dashboard → **New item** → ZIP 업로드.
2. **Store listing** 탭: Product details(상세 설명 · 카테고리 · 언어) → Graphic assets(스크린샷 · 작은 프로모션 타일) → Save draft.
3. **Privacy** 탭: Single purpose → Permission justification(권한별 사유) → Remote code = **No** → Data usage → Privacy policy URL → Limited Use 체크 → Save draft.
4. (있으면) **Test instructions**: 심사 담당자가 로그인 없이 확인할 수 있도록 테스트 방법 기재(각 시트 4-8 참고).
5. **Distribution** 탭: Visibility = Public, Regions = 전체(기본), Pricing = Free.
6. **Submit for review**.

---

## 3. 심사 거절 방지 체크리스트

### 3-1. 공통 체크리스트

- [ ] ZIP 안에 테스트(`tests/`), 스토어 자산(`store/`), README, 개발 스크립트가 **없다** (3종 모두 확인 완료 — 15 / 15 / 10개 파일).
- [ ] `manifest_version` = 3, 버전 `1.0.0`, 이름·요약이 매니페스트/`_locales` 실제 값과 일치한다.
- [ ] 스토어 제목은 45자 이내(매니페스트 한도 75자, 콘솔 안내는 45자 기준 자료가 있어 45자 이내가 안전), 요약은 **132자 이내**(글자수 표는 §7).
- [ ] 상세 설명에 키워드를 반복 나열하지 않는다(Keyword spam 금지) — 이 가이드의 문안을 그대로 사용.
- [ ] **Single purpose**가 한 문장으로 분명하고, 확장이 하는 일과 일치한다.
- [ ] `manifest.json`의 **모든 `permissions`·`host_permissions`·`content_scripts.matches`**마다 사유를 입력했다(§4-6 / §5-6 / §6-6, §8 검증표).
- [ ] **Remote code: No** — 모든 JS가 패키지 안에 있고 `eval`·외부 스크립트·CDN이 없다(ChatPack·UnitPrice는 `fetch/XHR/WebSocket` 자체가 0건, YT Note는 유튜브 자체 자막 API 1건만).
- [ ] **Privacy policy URL**이 로그아웃 상태에서 열리고, 방침 내용이 실제 동작(로컬 처리·수집 없음)과 일치한다. 문의 이메일 `tjdgml1000@gmail.com` 9곳 치환 완료.
- [ ] 데이터 사용 설문: 3종 모두 “수집하는 사용자 데이터 없음”에 해당 — 아래 4-7 문안대로 선택.
- [ ] Limited Use 3개 진술 체크(판매·무관 목적 사용·신용평가 사용 안 함).
- [ ] 스크린샷이 실제 UI를 그대로 보여 주며 과장·오해 소지가 없다(Example/데모 화면에는 표기를 남김 — UnitPrice 01의 `DEMO` 태그).
- [ ] 상표: ChatGPT·Claude·Gemini·YouTube·쿠팡·알리익스프레스·아마존·네이버 스마트스토어는 **호환 대상 사이트 이름**으로만 사용하고, 로고·브랜드 아이콘을 쓰거나 제휴·후원을 암시하지 않는다(이 가이드의 이미지·문구는 모두 지킴).
- [ ] 문의 이메일·게시자 이름이 실제 값이고, 2단계 인증 계정으로 제출한다.
- [ ] (EU 배포 시) Trader / Non-trader 선택란은 개인 개발자면 **Non-trader** 선택.

### 3-2. 확장별 추가 체크

**ChatPack**
- [ ] 호스트 접근은 4개 AI 사이트만이며, 각 사이트별 사유(§4-6)를 모두 입력.
- [ ] “대화 내용은 어디에도 전송되지 않는다”는 문구가 실제 코드(네트워크 API 0건)와 일치.
- [ ] 제목에 상표(ChatGPT 등)를 쓰지 않음 — `ChatPack` 브랜드만 사용.

**YT Note**
- [x] **영문 이름 46자 → 44자로 정리(§5-2)** 후 재패키징 완료(2026-12-30). 매니페스트는 75자까지 허용하지만 스토어 콘솔 한도(45자) 초과 리스크를 없앴음.
- [ ] `fetch`는 유튜브 자막 API(`https://*.youtube.com/api/timedtext`) 1개뿐임을 권한 사유에 명시.
- [ ] `demo.js`·`popup.html?demo=1`은 로컬 샘플 데이터이며 유튜브 접속과 무관함을 필요 시 Test instructions에 한 줄 기재.
- [ ] 상세 설명의 문의 이메일이 `tjdgml1000@gmail.com`으로 반영됐는지 확인.

**UnitPrice**
- [ ] `host_permissions`는 **없음**(선언하지 않음). 콘솔의 호스트 접근 경고는 `content_scripts.matches` 4개에서 발생하므로, 4개 사이트 각각의 사유(§6-6)를 입력.
- [ ] 현재 ZIP에는 제휴 링크·결제·외부 요청 코드가 전혀 없음 → 제휴/Pro 코드는 승인 후 다음 버전에 추가하고, 그때 방침·권한을 함께 갱신.
- [ ] `_locales`가 없어 매니페스트 이름·요약은 한국어 한 가지임을 인지(§6-2, §10). 상세 설명에 영문 섹션을 함께 넣어 영문 사용자도 이해할 수 있게 함.
- [ ] 스크린샷 01은 가상 쇼핑몰(`마트온`)과 `DEMO` 표기, 실제 상표 로고 없음.

---

## 4. ChatPack — 콘솔 입력 시트

### 4-1. 업로드 파일 · 자산

| 항목 | 경로 |
|---|---|
| 업로드 ZIP | `chrome-extensions/dist/chatpack-v1.0.0.zip` |
| 스크린샷 1 (대표) | `chrome-extensions/02-ai-chat-exporter/store/screenshots/01-hero-ko-light.png` — KO 팝업 + 내보내기 (라이트) |
| 스크린샷 2 | `chrome-extensions/02-ai-chat-exporter/store/screenshots/02-print-pdf-ko.png` — 인쇄 전용 A4 뷰(표·코드블록·체크리스트·인용문) 미리보기 |
| 스크린샷 3 | `chrome-extensions/02-ai-chat-exporter/store/screenshots/03-prompt-drawer-en-dark.png` — EN 팝업 + 프롬프트 서랍 (다크) |
| 프로모션 타일 440×280 | `chrome-extensions/02-ai-chat-exporter/store/promo-tile-440x280.png` |
| 아이콘 512 (참고) | `chrome-extensions/02-ai-chat-exporter/store/icon-512.png` |
| 개인정보처리방침 원문 | `chrome-extensions/02-ai-chat-exporter/PRIVACY.md` |

### 4-2. 이름 · 한 줄 요약 (매니페스트 `_locales` 실제 값)

| 언어 | 필드 | 문구 | 글자수 / 한도 |
|---|---|---|---:|
| English | 이름 | `ChatPack – AI Chat Exporter & Prompts` | 37 / 45 |
| 한국어 | 이름 | `ChatPack – AI 대화 내보내기 & 프롬프트` | 28 / 45 |
| English | 요약 | `Export ChatGPT, Claude & Gemini chats to clean Markdown or print-ready PDF. Local prompt drawer. 100% private.` | 110 / 132 |
| 한국어 | 요약 | `ChatGPT·Claude·Gemini 대화를 깨끗한 Markdown이나 인쇄용 PDF로 내보내고, 자주 쓰는 프롬프트를 보관하세요. 100% 로컬.` | 83 / 132 |

> 이름·요약은 ZIP의 `manifest.json` → `_locales/en|ko/messages.json`에서 자동으로 읽힙니다. 콘솔이 편집란을 보여 주면 위 문구를 그대로 붙여넣으세요. (`default_locale` = `en`)

### 4-3. 상세 설명

**English (붙여넣기용)**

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

**한국어 (붙여넣기용)**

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

### 4-4. 카테고리 · 언어 · 가격

| 항목 | 값 |
|---|---|
| Category | **Productivity (생산성)** |
| Store language | English (패키지 `default_locale` = `en`) — 한국어 로캘 상세 설명도 함께 입력 |
| Languages supported by item | English, 한국어 |
| Pricing | Free |
| Homepage / Support URL | (없으면 비워 둠 — 문의는 개인정보처리방침 이메일로) |

### 4-5. 단일 목적 (Single purpose)

- **EN:** Export the open AI conversation (ChatGPT, Claude, Gemini) that the user requests to Markdown or a print-ready PDF, and provide a local drawer of prompts the user can copy or insert into the chat input.
- **KO:** 사용자가 연 AI 대화(ChatGPT · Claude · Gemini)를 Markdown 또는 인쇄용 PDF로 내보내고, 저장한 프롬프트를 복사하거나 채팅 입력창에 넣는 것.

### 4-6. 권한별 요청 사유 (Permission justification)

`manifest.json` 실제 선언 전수: **`permissions`: `storage`, `activeTab`, `scripting` / `host_permissions`: 4개 / `content_scripts.matches`: 같은 4개 호스트**

| 선언 | EN (콘솔 입력란) | KO (참고) |
|---|---|---|
| `storage` | Saves the user's prompt drawer entries, language and theme locally via chrome.storage.local. Nothing is synced or transmitted. | 프롬프트·언어·테마 설정을 chrome.storage.local에 로컬 저장. 동기화·전송 없음. |
| `activeTab` | Reads the conversation from the single tab the user is viewing when they click the ChatPack icon. | 확장 아이콘을 클릭한 그 탭에서만 대화를 읽음. |
| `scripting` | Injects the local extractor script into an already-open AI chat tab when the content script is not yet attached (e.g. a page opened before install). | 설치·재로드 전에 이미 열려 있던 AI 탭에 로컬 추출 스크립트를 다시 연결. |
| `https://chatgpt.com/*` | Runs the read-only conversation extractor and prompt-insert helper on chatgpt.com only. Conversation text is processed locally and never sent anywhere. | chatgpt.com에서만 읽기 전용 추출 및 프롬프트 입력창 삽입. |
| `https://chat.openai.com/*` | Same read-only extractor and prompt-insert helper on chat.openai.com only (legacy ChatGPT domain). No data leaves the browser. | chat.openai.com(구 ChatGPT 도메인)에서만 동일 기능. |
| `https://claude.ai/*` | Same read-only extractor and prompt-insert helper on claude.ai only. No data leaves the browser. | claude.ai에서만 동일 기능. |
| `https://gemini.google.com/*` | Same read-only extractor and prompt-insert helper on gemini.google.com only. No data leaves the browser. | gemini.google.com에서만 동일 기능. |

> `content_scripts`의 `matches` 4개는 같은 호스트 접근을 “페이지 수정(프롬프트 입력창 삽입)”에 쓰는 선언입니다. 호스트 사유 1건당 위 문장을 그대로 넣으면 됩니다.

### 4-7. 데이터 사용 · 원격 코드 선언

- **Remote code:** No, I am not using remote code.
- **Data usage 체크박스:** 어떤 사용자 데이터도 수집(수집 = 기기 밖 전송)하지 않음 → **수집 항목 0개 선택**. “Website content” 역시 페이지 안에서만 처리되고 외부 전송이 없습니다.
- **Limited Use 진술 3개 모두 체크:**
  - 사용자 데이터를 제3자에게 판매·이전하지 않음
  - 단일 목적과 무관한 목적으로 사용·이전하지 않음
  - 신용도 평가·대출 목적으로 사용·이전하지 않음
- **Privacy policy URL:** `PRIVACY.md` 게시 주소 (예: `https://tjdgml1000.github.io/chrome-store-privacy/chatpack.html`)

### 4-8. 심사용 테스트 안내 (Test instructions)

```
1. Install and pin ChatPack. No account or payment is needed.
2. Open https://chatgpt.com/ (or https://claude.ai/ / https://gemini.google.com/) and start or open a conversation with at least one question and one answer.
3. Click the ChatPack icon. The popup should show “ChatGPT detected · N messages” (or the matching platform name).
4. Press “Copy Markdown”, “Save .md”, or “PDF / Print” (opens print.html in a new tab → choose “Save as PDF”).
5. In the “Prompt drawer” section, press “Copy” or “Insert” on any built-in prompt.
No data is sent to any server; the extension works entirely offline.
```

---

## 5. YT Note — 콘솔 입력 시트

### 5-1. 업로드 파일 · 자산

| 항목 | 경로 |
|---|---|
| 업로드 ZIP | `chrome-extensions/dist/yt-note-v1.0.0.zip` |
| 스크린샷 1 (대표) | `chrome-extensions/01-yt-transcript-note/store/screenshots/01-hero-ko-light.png` |
| 스크린샷 2 | `chrome-extensions/01-yt-transcript-note/store/screenshots/02-hero-en-dark.png` |
| 스크린샷 3 | `chrome-extensions/01-yt-transcript-note/store/screenshots/03-prompt-ko-light.png` |
| 스크린샷 4 | `chrome-extensions/01-yt-transcript-note/store/screenshots/04-features-en-light.png` |
| 스크린샷 5 | `chrome-extensions/01-yt-transcript-note/store/screenshots/05-options-ko-dark.png` |
| (참고) 팝업 단독 이미지 | `store/screenshots/popup-ko-light.png`, `popup-en-dark.png` — 스토어 업로드용은 위 5장(1280×800)만 |
| 프로모션 타일 440×280 | `chrome-extensions/01-yt-transcript-note/store/promo-tile-440x280.png` |
| 아이콘 512 (참고) | `chrome-extensions/01-yt-transcript-note/store/icon-512.png` |
| 개인정보처리방침 원문 | `chrome-extensions/01-yt-transcript-note/PRIVACY.md` |

### 5-2. 이름 · 한 줄 요약

| 언어 | 필드 | 문구 | 글자수 / 한도 |
|---|---|---|---:|
| 한국어 | 이름 (패키지 `ko`) | `YT Note — 유튜브 자막·타임스탬프 노트` | 25 / 45 |
| English | 이름 (패키지 `en`, 2026-12-30 수정) | `YT Note — YouTube Captions to Markdown Notes` | 44 / 45 ✅ |
| 한국어 | 요약 (패키지 `ko`) | `유튜브 자막과 타임스탬프를 마크다운 노트로 추출해 복사·.md 다운로드·AI 요약 프롬프트까지 한 번에. 서버 없이 브라우저에서만 동작합니다.` | 79 / 132 |
| English | 요약 (패키지 `en`) | `Turn YouTube captions and timestamps into clean Markdown notes. Copy, download .md, and add an AI summary prompt — 100% local.` | 126 / 132 |

> ✅ **영문 이름 44자로 수정 완료 (2026-12-30):** `chrome-extensions/01-yt-transcript-note/_locales/en/messages.json`의 `extName.message`를 `YT Note — YouTube Captions to Markdown Notes`(44자)로 고치고 `chrome-extensions/dist/yt-note-v1.0.0.zip`을 재패키징했습니다(런타임 15개 파일, 루트 `manifest.json` 유지, `store/`·`tests/`·`tools/`·`README.md`·`PRIVACY.md` 제외). 이 ZIP을 그대로 업로드하면 됩니다.

### 5-3. 상세 설명

**한국어 (붙여넣기용)** — 문의 이메일은 `tjdgml1000@gmail.com`으로 반영되어 있습니다.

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

**English (붙여넣기용)** — 문의 이메일은 `tjdgml1000@gmail.com`으로 반영되어 있습니다.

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

### 5-4. 카테고리 · 언어 · 가격

| 항목 | 값 |
|---|---|
| Category | **Productivity (생산성)** |
| Store language | 한국어 (패키지 `default_locale` = `ko`) — English 로캘 상세 설명도 함께 입력 |
| Languages supported by item | 한국어, English |
| Pricing | Free (현재 Pro 기능은 잠금 표시만 있고 결제 없음) |

### 5-5. 단일 목적 (Single purpose)

- **EN:** Extract the current YouTube video's captions and timestamps into a Markdown note that the user can copy or download, optionally adding an AI summary prompt header.
- **KO:** 현재 유튜브 영상의 자막과 타임스탬프를 마크다운 노트로 추출해 복사·다운로드하고, 필요 시 AI 요약 프롬프트 헤더를 붙이는 것.

### 5-6. 권한별 요청 사유 (Permission justification)

`manifest.json` 실제 선언 전수: **`permissions`: `storage`, `activeTab`, `scripting` / `host_permissions`: `*://*.youtube.com/*` / `content_scripts.matches`: `*://*.youtube.com/watch*`**

| 선언 | EN (콘솔 입력란) | KO (참고) |
|---|---|---|
| `storage` | Saves UI preferences only (language, theme, timestamp and prompt-header toggles) in chrome.storage.local. Nothing is transmitted. | UI 설정(언어, 테마, 토글 2종)만 로컬 저장. 전송 없음. |
| `activeTab` | Checks that the current tab is a YouTube video page (youtube.com/watch) when the user clicks the YT Note icon. | 아이콘 클릭 시 현재 탭이 유튜브 영상 페이지인지 확인. |
| `scripting` | Reads caption metadata (ytInitialPlayerResponse) in the YouTube page's MAIN world and injects the local content script when it is not yet attached. | 유튜브 페이지 MAIN 월드에서 자막 메타데이터를 읽고, 필요 시 로컬 콘텐츠 스크립트를 주입. |
| `*://*.youtube.com/*` (host) | Reads the current YouTube page's video metadata and captions, and requests YouTube's own caption file (https://*.youtube.com/api/timedtext). Also used for the content script on /watch pages. No other hosts are accessed. | 현재 유튜브 영상 메타데이터·자막 읽기와 유튜브 자체 자막 파일 요청(https://*.youtube.com/api/timedtext)에만 사용. 다른 호스트 접근 없음. |
| `*://*.youtube.com/watch*` (content_scripts) | Runs the caption extractor on YouTube watch pages only. | 유튜브 watch 페이지에서만 자막 추출기 실행. |

### 5-7. 데이터 사용 · 원격 코드 선언

- **Remote code:** No, I am not using remote code.
- **Data usage:** 수집 없음(0개 선택). 자막·제목·채널명은 유튜브 페이지 → 브라우저 안에서만 처리, 외부 서버로 전송 없음. 외부 요청은 유튜브 자체 자막 엔드포인트 1건뿐.
- **Limited Use 진술 3개 모두 체크.**
- **Privacy policy URL:** `PRIVACY.md` 게시 주소 (예: `https://tjdgml1000.github.io/chrome-store-privacy/yt-note.html`)

### 5-8. 심사용 테스트 안내 (Test instructions)

```
1. Install and pin YT Note. No account or payment is needed.
2. Open a YouTube video that has captions — manual or auto-generated (e.g. a TED talk or any video with the “Show transcript” button in the description).
3. Click the YT Note icon. The popup should show the video title, channel, duration and a caption source badge (manual / auto / transcript panel).
4. Toggle “타임스탬프 포함” and “AI 요약 프롬프트 헤더”, then press “Markdown 복사” or “.md 다운로드”.
5. If captions are unavailable, the extension falls back to opening YouTube's transcript panel and reading it; if a video has no captions at all, a clear message is shown.
The only network request is YouTube's own caption endpoint (https://*.youtube.com/api/timedtext).
```

---

## 6. UnitPrice — 콘솔 입력 시트

### 6-1. 업로드 파일 · 자산

| 항목 | 경로 |
|---|---|
| 업로드 ZIP | `chrome-extensions/dist/unitprice-v1.0.0.zip` |
| 스크린샷 1 (대표) | `chrome-extensions/03-unit-price-badge/store/screenshots/01-price-badges-ko.png` — 가상 쇼핑몰 목록(쿠팡 스타일) 단가 배지 시연 |
| 스크린샷 2 | `chrome-extensions/03-unit-price-badge/store/screenshots/02-calculator-ko.png` — 실제 팝업 A/B 비교 계산기 |
| 스크린샷 3 | `chrome-extensions/03-unit-price-badge/store/screenshots/03-multi-unit-parsing-ko.png` — 다중 단위 파싱 예시 8건 |
| 프로모션 타일 440×280 | `chrome-extensions/03-unit-price-badge/store/promo-tile-440x280.png` |
| 아이콘 512 (참고) | `chrome-extensions/03-unit-price-badge/store/icon-512.png` |
| 개인정보처리방침 원문 | `chrome-extensions/03-unit-price-badge/PRIVACY.md` |

### 6-2. 이름 · 한 줄 요약

| 언어 | 필드 | 문구 | 글자수 / 한도 |
|---|---|---|---:|
| 한국어 | 이름 (매니페스트, `_locales` 없음) | `UnitPrice — 단위당 최저가 배지` | 22 / 45 |
| English | 이름 (권장 표기·상세 설명용) | `UnitPrice — Real Unit Price Badge` | 33 / 45 |
| 한국어 | 요약 (매니페스트 `description` 실제 값) | `상품 가격 옆에 100ml당·100g당·10매당·1개당 진짜 단가를 자동 표시. 쿠팡·알리익스프레스·아마존·네이버 스마트스토어 지원. 외부 서버 없음.` | 84 / 132 |
| English | 요약 (권장 — 콘솔 편집란이 있으면 사용) | `See the real unit price (per 100 ml, 100 g, 10 sheets, or each) next to prices on Coupang, AliExpress, Amazon, and Naver SmartStore.` | 132 / 132 |
| 한국어 | 요약 (대안 — 더 짧게) | `쿠팡·알리익스프레스·아마존·네이버 스마트스토어 상품 가격 옆에 100ml당·100g당·10매당·1개당 진짜 단가를 자동으로 표시합니다.` | 75 / 132 |

> UnitPrice는 `_locales`가 없는 단일 언어 패키지라, ZIP에서 읽히는 이름·요약은 위 한국어 한 가지입니다. 콘솔의 Store language는 **한국어**로 두고, 상세 설명에는 아래 영문 섹션을 함께 넣으면 영문 사용자도 내용을 이해할 수 있습니다. (다국어 매니페스트 분리는 다음 버전 과제 — §10)

### 6-3. 상세 설명

**English (붙여넣기용)**

```
Stop guessing which size is actually cheaper.

UnitPrice reads the product title and price on Coupang, AliExpress, Amazon, and Naver Smart Store, then places a small, unobtrusive badge right next to the price: per 100 ml, per 100 g, per 10 sheets, or each.

What it does
• Automatic unit-price badge on product pages (e.g. $0.47 per 100ml, ₩200 per 100g)
• Understands Korean and English bundle notation: 500ml x 3, 1+1, 100 sheets 4 packs, 1.5kg, 12 fl oz pack of 6, 32 ct, pack of 3, and more
• Smart bundle math — multiplies size by pack count, handles 1+1 / 2+1 deals, ignores dimensions like 100 x 200 cm
• Popup unit-price calculator: compare Product A vs Product B side by side; the cheaper option is highlighted in green with the exact savings percentage
• Toggle the badge on/off and choose Auto / KRW / USD display currency
• Korean & English interface, light & dark mode

Privacy first
• No account, no analytics, no external servers, no remote code
• All parsing and math happen locally in your browser
• Only permission requested: storage (to sync your settings)

Good to know
• Prices are not converted between currencies; the currency selector only changes formatting/detection
• UnitPrice adds a badge next to the existing price and never changes the price shown by the store

A tiny tool for smarter grocery, household, and supplement shopping.
```

**한국어 (붙여넣기용)**

```
"1.5L가 진짜 더 싼 걸까?" 이제 눈으로 계산하지 마세요.

UnitPrice는 쿠팡, 알리익스프레스, 아마존, 네이버 스마트스토어 상품 페이지의 제목과 판매가를 읽어, 가격 옆에 작고 깔끔한 단위당 가격 배지를 자동으로 붙여 줍니다. 100ml당, 100g당, 10매당, 1개당 중 상품에 맞는 기준으로 표시합니다.

주요 기능
• 상품 가격 옆 자동 단가 배지 (예: 100ml당 300원, 10매당 200원, 1개당 1,500원)
• 한국어·영어 복합 표기 파싱: 500ml x 3개, 1+1, 2+1, 100매 4팩, 1.5kg, 1.5리터, 12 fl oz pack of 6, 32 ct, pack of 3, 120정, 30캡슐 2개입 등
• 묶음 수량 자동 계산 — 500ml 3개입 x 2 → 3,000ml, 100매 4팩 → 400매
• 100 x 200 cm 같은 치수, 12개월 같은 기간, 단위 없는 숫자는 단가로 오인하지 않음
• 단가 비교 계산기: 상품 A와 B를 나란히 입력하면 더 싼 쪽을 초록색으로 강조하고 최저가 배지와 절약률(%)을 표시
• 배지 ON/OFF 토글, 표시 통화 자동 / KRW / USD
• 한/영 전환, 라이트·다크 모드, 모션 최소화 설정 대응

개인정보 보호
• 계정·분석 도구·외부 서버·원격 코드 없음
• 모든 파싱과 계산은 사용자의 브라우저 안에서만 처리
• 요청 권한은 storage 하나뿐 (설정 동기화용)

참고
• 통화 간 환율 변환은 하지 않으며, 통화 설정은 표시 형식/자동 감지에만 사용됩니다
• 기존에 표시된 판매가를 바꾸지 않고, 그 옆에 참고용 배지만 추가합니다
```

### 6-4. 카테고리 · 언어 · 가격

| 항목 | 값 |
|---|---|
| Category | **Shopping (쇼핑)** |
| Store language | 한국어 |
| Languages supported by item | 한국어, English (UI 한/영 전환 내장) |
| Pricing | Free |

### 6-5. 단일 목적 (Single purpose)

- **EN:** Compute and display normalized unit prices (per 100ml, per 100g, per 10 sheets, or each) next to product prices on supported shopping sites, and provide a local A/B unit-price calculator.
- **KO:** 지원 쇼핑몰 상품 가격 옆에 단위당 가격(100ml당·100g당·10매당·1개당)을 표시하고, 로컬 A/B 단가 비교 계산기를 제공하는 것.

### 6-6. 권한별 요청 사유 (Permission justification)

`manifest.json` 실제 선언 전수: **`permissions`: `storage` 하나 / `host_permissions`: 선언 없음 / `content_scripts.matches`: 4개 사이트**

| 선언 | EN (콘솔 입력란) | KO (참고) |
|---|---|---|
| `storage` | Saves the user's badge on/off, display currency and language preferences and syncs them via Chrome Sync. No page content is stored. | 배지 ON/OFF·표시 통화·언어 설정을 Chrome Sync에 저장. 페이지 내용은 저장하지 않음. |
| `https://*.coupang.com/*` (content_scripts) | Shows a read-only unit-price badge next to the product price on Coupang product pages. The title and price are parsed locally and never sent anywhere. | 쿠팡 상품 페이지의 가격 옆에 읽기 전용 단가 배지 표시. 로컬 파싱, 전송 없음. |
| `https://*.aliexpress.com/*` (content_scripts) | Shows a read-only unit-price badge next to the product price on AliExpress product pages. Parsed locally; nothing is transmitted. | 알리익스프레스 상품 페이지에서 동일. |
| `https://*.amazon.com/*` (content_scripts) | Shows a read-only unit-price badge next to the product price on Amazon product pages. Parsed locally; nothing is transmitted. | 아마존 상품 페이지에서 동일. |
| `https://smartstore.naver.com/*` (content_scripts) | Shows a read-only unit-price badge next to the product price on Naver Smart Store product pages. Parsed locally; nothing is transmitted. | 네이버 스마트스토어 상품 페이지에서 동일. |

> `host_permissions` 키는 매니페스트에 **없습니다**. 콘솔의 호스트 접근 안내는 `content_scripts.matches` 4개에서 나오므로 위 4개 사유만 채우면 전부 덮입니다.

### 6-7. 데이터 사용 · 원격 코드 선언

- **Remote code:** No, I am not using remote code.
- **Data usage:** 수집 없음(0개 선택). 상품명·가격 텍스트는 배지 계산을 위해 브라우저 안에서만 처리, 외부 전송·저장 없음. 설정값만 `chrome.storage.sync`(사용자 본인 Chrome 계정 동기화)에 저장.
- **Limited Use 진술 3개 모두 체크.**
- **Privacy policy URL:** `PRIVACY.md` 게시 주소 (예: `https://tjdgml1000.github.io/chrome-store-privacy/unitprice.html`)

### 6-8. 심사용 테스트 안내 (Test instructions)

```
1. Install and pin UnitPrice. No account or payment is needed.
2. Open a product page on a supported site that shows the product title and price in the page: coupang.com, aliexpress.com, amazon.com, or smartstore.naver.com. A small green badge should appear right next to the price (e.g. “100ml당 200원” or “$0.47 per 100ml”) for titles containing a size or quantity such as “500ml x 3개”, “1.5L” or “100매 4팩”.
3. Click the UnitPrice icon → in the popup press “예시 채우기” (Fill example). Product A (3,000 / 500ml x 3개) shows “100ml당 200원” and Product B (4,500 / 1.5L) shows “100ml당 300원”; A is highlighted as the best price with the exact savings percentage.
4. The popup calculator works offline and does not depend on any shopping site being accessible from your region.
The extension makes no network requests; all parsing happens locally.
```

---

## 7. 글자수 검증표 (실제 값 기준)

| 확장 | 필드 | 문구 | 글자수 | 한도 | 판정 |
|---|---|---|---:|---:|:--:|
| ChatPack | KO 이름 | ChatPack – AI 대화 내보내기 & 프롬프트 | 28 | 45 | ✅ |
| ChatPack | EN 이름 | ChatPack – AI Chat Exporter & Prompts | 37 | 45 | ✅ |
| ChatPack | KO 요약 | ChatGPT·Claude·Gemini 대화를 깨끗한 Markdown이나 인쇄용 PDF로 내보내고, 자주 쓰는 프롬프트를 보관하세요. 100% 로컬. | 83 | 132 | ✅ |
| ChatPack | EN 요약 | Export ChatGPT, Claude & Gemini chats to clean Markdown or print-ready PDF. Local prompt drawer. 100% private. | 110 | 132 | ✅ |
| YT Note | KO 이름 | YT Note — 유튜브 자막·타임스탬프 노트 | 25 | 45 | ✅ |
| YT Note | EN 이름 (패키지, 2026-12-30 수정) | YT Note — YouTube Captions to Markdown Notes | 44 | 45 | ✅ |
| YT Note | KO 요약 | 유튜브 자막과 타임스탬프를 마크다운 노트로 추출해 복사·.md 다운로드·AI 요약 프롬프트까지 한 번에. 서버 없이 브라우저에서만 동작합니다. | 79 | 132 | ✅ |
| YT Note | EN 요약 | Turn YouTube captions and timestamps into clean Markdown notes. Copy, download .md, and add an AI summary prompt — 100% local. | 126 | 132 | ✅ |
| UnitPrice | 이름 | UnitPrice — 단위당 최저가 배지 | 22 | 45 | ✅ |
| UnitPrice | KO 요약 (매니페스트) | 상품 가격 옆에 100ml당·100g당·10매당·1개당 진짜 단가를 자동 표시. 쿠팡·알리익스프레스·아마존·네이버 스마트스토어 지원. 외부 서버 없음. | 84 | 132 | ✅ |
| UnitPrice | EN 요약 (권장) | See the real unit price (per 100 ml, 100 g, 10 sheets, or each) next to prices on Coupang, AliExpress, Amazon, and Naver SmartStore. | 132 | 132 | ✅ (한도 딱 맞음) |

---

## 8. manifest ↔ 가이드 권한 100% 일치 검증

`chrome-extensions/dist/*.zip` 안의 `manifest.json`(폴더의 `manifest.json`과 동일)을 기준으로 전수 대조했습니다.

| 확장 | manifest 선언 | 값 | 가이드 사유 입력란 | 일치 |
|---|---|---|---|:--:|
| ChatPack | `permissions` | `storage` | §4-6 `storage` | ✅ |
| ChatPack | `permissions` | `activeTab` | §4-6 `activeTab` | ✅ |
| ChatPack | `permissions` | `scripting` | §4-6 `scripting` | ✅ |
| ChatPack | `host_permissions` | `https://chatgpt.com/*` | §4-6 | ✅ |
| ChatPack | `host_permissions` | `https://chat.openai.com/*` | §4-6 | ✅ |
| ChatPack | `host_permissions` | `https://claude.ai/*` | §4-6 | ✅ |
| ChatPack | `host_permissions` | `https://gemini.google.com/*` | §4-6 | ✅ |
| ChatPack | `content_scripts.matches` | 위 4개 호스트와 동일 | §4-6 주석 | ✅ |
| YT Note | `permissions` | `storage` | §5-6 `storage` | ✅ |
| YT Note | `permissions` | `activeTab` | §5-6 `activeTab` | ✅ |
| YT Note | `permissions` | `scripting` | §5-6 `scripting` | ✅ |
| YT Note | `host_permissions` | `*://*.youtube.com/*` | §5-6 host | ✅ |
| YT Note | `content_scripts.matches` | `*://*.youtube.com/watch*` | §5-6 content_scripts | ✅ |
| UnitPrice | `permissions` | `storage` | §6-6 `storage` | ✅ |
| UnitPrice | `host_permissions` | (선언 없음) | — | ✅ |
| UnitPrice | `content_scripts.matches` | `https://*.coupang.com/*` | §6-6 | ✅ |
| UnitPrice | `content_scripts.matches` | `https://*.aliexpress.com/*` | §6-6 | ✅ |
| UnitPrice | `content_scripts.matches` | `https://*.amazon.com/*` | §6-6 | ✅ |
| UnitPrice | `content_scripts.matches` | `https://smartstore.naver.com/*` | §6-6 | ✅ |

검증 스크립트: `python3 chrome-extensions/tools/verify_store_assets.py` — manifest ↔ 가이드 문자열, 이미지 크기, ZIP 내용, 글자수 한도를 자동 점검합니다(요약 결과는 §11).

---

## 9. 스토어 이미지 목록 (전체)

| 확장 | 파일 | 크기 | 내용 |
|---|---|---:|---|
| ChatPack | `store/screenshots/01-hero-ko-light.png` | 1280×800 | KO·라이트 팝업(내보내기 카드: ChatGPT 감지·4메시지·역할 필터·Markdown 복사/.md 저장/PDF·인쇄·프롬프트 서랍) |
| ChatPack | `store/screenshots/02-print-pdf-ko.png` | 1280×800 | 인쇄 전용 뷰(print.html) — 제목·메타·Q/A·중첩 리스트·체크리스트·인용문·Python 코드블록·표 |
| ChatPack | `store/screenshots/03-prompt-drawer-en-dark.png` | 1280×800 | EN·다크 팝업 — 프롬프트 서랍 5종(복사/입력/삭제) |
| ChatPack | `store/promo-tile-440x280.png` | 440×280 | 아이콘 + ChatPack + “AI chats → Markdown & PDF” |
| ChatPack | `store/icon-512.png` | 512×512 | 512 아이콘 마스터 |
| UnitPrice | `store/screenshots/01-price-badges-ko.png` | 1280×800 | 가상 쇼핑몰(마트온·DEMO) 목록 6개 상품에 실제 `.up-badge` 출력(100ml당 200원 / 300원 / 60원, 10매당 105원, 1개당 133원, 100g당 660원) |
| UnitPrice | `store/screenshots/02-calculator-ko.png` | 1280×800 | 실제 팝업: 3,000 / 500ml x 3개 vs 4,500 / 1.5L → “A가 100ml당 100원 더 저렴해요 · 약 33% 절약” |
| UnitPrice | `store/screenshots/03-multi-unit-parsing-ko.png` | 1280×800 | UnitParser 실제 계산 8건(500ml x 3개, 1+1, 2+1, 100매 4팩, 1.5kg, 12 fl oz pack of 6, 32 ct, 30캡슐 2개입) |
| UnitPrice | `store/promo-tile-440x280.png` | 440×280 | 아이콘 + UnitPrice + “Real unit price badges” |
| UnitPrice | `store/icon-512.png` | 512×512 | 512 아이콘 마스터 |
| YT Note | `store/screenshots/01~05-*.png` | 1280×800 ×5 | 기존 완비 (hero KO light / hero EN dark / prompt KO light / features EN light / options KO dark) |
| YT Note | `store/screenshots/popup-ko-light.png` · `popup-en-dark.png` | 800×1424 / 800×1450 | 팝업 단독 원본(참고용, 스토어 업로드 아님) |
| YT Note | `store/promo-tile-440x280.png` | 440×280 | 기존 완비 |
| YT Note | `store/icon-512.png` | 512×512 | 기존 완비 |

**스크린샷은 어떻게 만들었나 (사실 근거):**
- ChatPack 3장: 실제 `popup.html` / `print.html`을 Playwright Chromium으로 렌더링. `chrome.*` API는 최소 mock으로 대체하고, 가상의 샘플 대화(카드 내역 분류 Q&A)를 실제 변환기(`lib/converter.js`의 `buildPrintArticle`)로 변환한 결과를 인쇄 뷰에 넣었습니다. 실제 계정·대화 내용은 사용하지 않았습니다.
- UnitPrice 3장: 배지는 실제 `unit-parser.js` + `content.css`의 `.up-badge` 마크업으로, 팝업은 실제 `popup.html`에서 내장 “예시 채우기”를 누른 화면입니다. 상품명·가격은 가상이며 로고·실제 상표는 쓰지 않았습니다(`DEMO` 태그 표기).
- 두 확장 모두 렌더링 중 콘솔·페이지 오류 0건, 외부 네트워크 요청 0건을 확인했습니다.

---

## 10. 알려진 리스크 · 후속 작업

1. **YT Note 영문 이름 (해결됨, 2026-12-30):** 46자 → 44자(`YT Note — YouTube Captions to Markdown Notes`)로 수정하고 `dist/yt-note-v1.0.0.zip`을 재패키징했습니다. 남은 것은 콘솔 업로드뿐입니다.
2. **UnitPrice `_locales` 없음:** 매니페스트 이름·요약이 한국어 하나뿐입니다. 영문 스토어 노출을 원하면 다음 버전에서 `_locales/en|ko`로 이름·요약을 분리(이름 45자 이내, 요약 132자 이내)해 재패키징하는 것이 깔끔합니다. 지금은 상세 설명에 영문 섹션을 병기하는 방식으로 대응.
3. **~~이메일 placeholder 9곳~~ (해결됨, 2026-12-30):** 세 PRIVACY.md의 문의 이메일 9곳과 privacy-site HTML 4종의 문의 이메일을 `tjdgml1000@gmail.com`으로 치환 완료.
4. **제휴·유료화(UnitPrice/ChatPack/YT Note):** 현재 ZIP에는 결제·제휴 링크·외부 요청 코드가 없습니다. 다음 버전에서 추가할 때는 (a) 권한·호스트 추가, (b) 개인정보처리방침 갱신(외부 결제/제휴 고지), (c) 제휴 표시 의무 준수, (d) “무료 기능은 계속 오프라인”을 지켜야 합니다.
5. **마퀴 타일(1400×560) 미제작:** 선택 항목이라 이번 범위에서 만들지 않았습니다. 필요하면 같은 스테이지(1280×800) 디자인을 1400×560으로 확장해 생성 가능.
6. **스토어 스크린샷은 한국어 중심:** ChatPack 3장 중 1장(프롬프트 서랍)이 English·다크입니다. English 로캘 전용 스크린샷이 필요하면 `tools/screenshot_store.py`의 `SHOTS`에 `lang: "en"` 항목을 추가해 렌더링하면 됩니다.

---

## 11. 재생성 · 검증 명령

```bash
# (1) ChatPack 스크린샷 3장 + 프로모션 타일/512 아이콘
cd chrome-extensions/02-ai-chat-exporter
LD_LIBRARY_PATH=/workspace/tmp/chromelibs/usr/lib/x86_64-linux-gnu python3 tools/screenshot_store.py
python3 tools/make_promo_tile.py

# (2) UnitPrice 스크린샷 3장 + 프로모션 타일/512 아이콘
cd ../03-unit-price-badge
LD_LIBRARY_PATH=/workspace/tmp/chromelibs/usr/lib/x86_64-linux-gnu python3 tools/screenshot_store.py
python3 tools/make_promo_tile.py

# (3) 가이드 · 자산 · 권한 일치 자동 검증 (Pillow 필요)
cd ..
python3 tools/verify_store_assets.py
```

- `screenshot_store.py`는 Playwright Chromium이 필요하며, 실행 시 임시 `FONTCONFIG_FILE`(Noto Sans CJK KR/Liberation 매핑)을 스스로 만들어 씁니다. `LD_LIBRARY_PATH`는 이 환경의 Chromium 라이브러리 경로 예시입니다.
- 재현 스크립트 · 스테이지: `02-ai-chat-exporter/tools/{screenshot_store.py,store_stage.html,make_promo_tile.py}`, `03-unit-price-badge/tools/{screenshot_store.py,store_stage.html,demo_mall.html,demo_parser.html,make_promo_tile.py}`.
- 가이드 문구를 바꾼 뒤에는 (3)의 검증 스크립트를 다시 돌려 §7·§8 표와 실제 값이 어긋나지 않게 하세요.
