# ChatPack — Privacy Policy / 개인정보처리방침

**Extension:** ChatPack – AI Chat Exporter & Prompts (Chrome Extension, Manifest V3)
**Effective date / 시행일:** 2026-12-30
**Version / 버전:** 1.0.0
**Contact / 문의:** `tjdgml1000@gmail.com`

> 이 문서는 Chrome Web Store “Privacy policy URL”에 올릴 초안입니다. GitHub Pages, Notion 공개 페이지 등 공개 URL에 게시한 뒤 주소를 제출하세요.
> This is a draft policy for the Chrome Web Store “Privacy policy URL” field. Publish it at a public URL and submit that link.

---

## English

### 1. Summary
ChatPack exports the AI conversation you are viewing (ChatGPT, Claude or Gemini) to Markdown or a print-ready PDF and keeps a local drawer of prompts you save. **It does not collect, transmit, sell or share any personal data.** Everything happens inside your browser on your device.

### 2. What ChatPack does with your data
- **Conversation content.** When you open the ChatPack popup on chatgpt.com, chat.openai.com, claude.ai or gemini.google.com, the extension reads the conversation currently displayed in that tab, converts it inside the popup, and produces the Markdown text, the `.md` file you save, or the print view you open. The conversation is never sent over the network.
- **Temporary print payload.** When you choose “PDF / Print”, the prepared, sanitised article is placed in `chrome.storage.session` (in-memory browser storage that is cleared when the browser closes) and rendered in a local extension page (`print.html`). It is not written to disk by the extension.
- **Prompts and settings.** Prompts you create, the built-in prompts enabled state, your language choice, theme and role-filter choice are stored in `chrome.storage.local` on your device only.
- **No analytics, no advertising, no tracking, no remote code.** The extension contains no network APIs (no fetch, XMLHttpRequest, WebSocket, beacon calls), no third-party scripts, no external fonts or images.

### 3. Permissions and why they are needed
| Permission | Purpose |
|---|---|
| `storage` | Save your prompt drawer, language, theme and role-filter settings locally. |
| `activeTab` | Read the conversation from the single tab where you clicked the extension icon. |
| `scripting` | Re-attach the local extractor script to an AI chat tab that was already open before the extension was installed or reloaded. |
| Host access: `chatgpt.com`, `chat.openai.com`, `claude.ai`, `gemini.google.com` | Run the read-only conversation extractor and the “insert prompt” helper on these four AI chat sites only. |

The extension cannot read other websites, your browsing history, passwords, bookmarks or files.

### 4. Data sharing and sale
We do not sell, rent, transfer or share any user data with third parties. We do not use user data for advertising, creditworthiness or any purpose unrelated to ChatPack’s single purpose.

### 5. Data retention and deletion
- Prompts and settings stay on your device until you delete them in the popup or uninstall the extension (uninstalling removes all extension data from Chrome).
- The temporary print payload is cleared automatically when the browser session ends.
- Files you export (`.md`, PDF) are saved wherever you choose on your device and remain under your control.
- We hold no server-side copy of anything, so there is no remote data to request or erase.

### 6. Chrome Web Store Limited Use compliance
ChatPack’s use of information is limited to the single purpose of exporting the conversation you request and providing your saved prompts. No user data is collected or transferred to any server.

### 7. Children
ChatPack is a general productivity tool and is not directed to children.

### 8. Changes
If a future version adds an optional paid plan or any network feature (for example license verification through a payment provider), this policy will be updated before release and the change will be described in the extension’s release notes. The conversation content will never be sent to a server.

### 9. Contact
Questions about this policy: `tjdgml1000@gmail.com`.

---

## 한국어

### 1. 요약
ChatPack은 현재 보고 있는 AI 대화(ChatGPT · Claude · Gemini)를 Markdown과 인쇄용 PDF로 내보내고, 사용자가 저장한 프롬프트를 로컬에 보관하는 확장 프로그램입니다. **어떤 개인정보도 수집·전송·판매·공유하지 않습니다.** 모든 처리는 사용자의 기기, 브라우저 안에서만 이루어집니다.

### 2. ChatPack이 데이터를 다루는 방식
- **대화 내용.** chatgpt.com · chat.openai.com · claude.ai · gemini.google.com 에서 ChatPack 팝업을 열면, 확장은 지금 그 탭에 표시된 대화를 읽어 팝업 안에서 변환하고, Markdown 텍스트 · 저장할 `.md` 파일 · 인쇄 뷰를 만듭니다. 대화 내용은 네트워크로 전송되지 않습니다.
- **인쇄용 임시 데이터.** “PDF / 인쇄”를 선택하면, 정리·살균된 문서가 `chrome.storage.session`(브라우저 종료 시 지워지는 메모리 저장소)에 잠시 담겨 로컬 확장 페이지(`print.html`)에 표시됩니다. 확장이 이를 디스크에 기록하지는 않습니다.
- **프롬프트와 설정.** 사용자가 추가한 프롬프트, 기본 프롬프트 표시 여부, 언어, 테마, 역할 필터 선택은 사용자 기기의 `chrome.storage.local`에만 저장됩니다.
- **분석 · 광고 · 추적 · 원격 코드 없음.** 확장에는 네트워크 API 호출(fetch, XMLHttpRequest, WebSocket, sendBeacon)이 전혀 없고, 제3자 스크립트·외부 폰트·외부 이미지도 사용하지 않습니다.

### 3. 권한과 사용 이유
| 권한 | 사용 목적 |
|---|---|
| `storage` | 프롬프트 서랍, 언어, 테마, 역할 필터 설정을 로컬에 저장 |
| `activeTab` | 확장 아이콘을 클릭한 바로 그 탭에서 대화를 읽음 |
| `scripting` | 확장 설치·재로드 전에 이미 열려 있던 AI 대화 탭에 로컬 추출 스크립트를 다시 연결 |
| 호스트 접근: `chatgpt.com`, `chat.openai.com`, `claude.ai`, `gemini.google.com` | 위 4개 AI 대화 사이트에서만 읽기 전용 대화 추출과 “프롬프트 입력창 삽입” 동작 수행 |

이 확장은 다른 웹사이트, 방문 기록, 비밀번호, 북마크, 파일을 읽을 수 없습니다.

### 4. 제3자 제공 및 판매
어떤 사용자 데이터도 제3자에게 판매·대여·이전·공유하지 않습니다. 광고, 신용 평가, 또는 ChatPack의 단일 목적과 무관한 어떤 목적으로도 사용자 데이터를 이용하지 않습니다.

### 5. 보관 및 삭제
- 프롬프트와 설정은 팝업에서 삭제하거나 확장을 제거할 때까지(제거 시 Chrome이 확장 데이터를 모두 삭제) 사용자 기기에 남습니다.
- 인쇄용 임시 데이터는 브라우저 세션이 끝나면 자동으로 사라집니다.
- 사용자가 내보낸 파일(`.md`, PDF)은 사용자가 지정한 위치에 저장되며 사용자의 관리 하에 있습니다.
- 개발자는 서버에 어떤 사본도 보관하지 않으므로, 요청하거나 삭제할 원격 데이터가 존재하지 않습니다.

### 6. Chrome Web Store 제한적 사용(Limited Use) 준수
ChatPack의 정보 사용은 “사용자가 요청한 대화를 내보내고 저장된 프롬프트를 제공한다”는 단일 목적에 한정됩니다. 어떤 사용자 데이터도 수집되거나 서버로 전송되지 않습니다.

### 7. 아동
ChatPack은 일반 생산성 도구이며 아동을 대상으로 하지 않습니다.

### 8. 변경
향후 버전에서 선택적 유료 플랜이나 네트워크 기능(예: 결제 사업자를 통한 라이선스 확인)이 추가되면, 출시 전에 이 방침을 먼저 갱신하고 변경 내용을 릴리스 노트에 적습니다. 대화 내용은 어떤 경우에도 서버로 보내지 않습니다.

### 9. 문의
이 방침에 대한 문의: `tjdgml1000@gmail.com`
