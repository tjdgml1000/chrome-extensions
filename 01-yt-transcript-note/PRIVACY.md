# YT Note — Privacy Policy / 개인정보처리방침

**Extension:** YT Note — 유튜브 자막·타임스탬프 노트 (Chrome Extension, Manifest V3)
**Effective date / 시행일:** 2026-12-30
**Version / 버전:** 1.0.0
**Contact / 문의:** `tjdgml1000@gmail.com`

> 이 문서는 Chrome Web Store “Privacy policy URL”에 올릴 방침입니다. GitHub Pages 등 공개 URL에 게시한 뒤 주소를 제출하세요.
> This is the privacy policy for the Chrome Web Store “Privacy policy URL” field. Publish it at a public URL and submit that link.

---

## 한국어

### 1. 수집하는 개인정보
YT Note(이하 “확장 프로그램”)는 개인정보를 수집하지 않습니다. 회원가입·로그인·분석 도구·광고·트래커가 없습니다.

### 2. 데이터 처리 위치
- 자막, 영상 제목, 채널명, 영상 길이, URL은 사용자가 연 YouTube 페이지에서 사용자의 브라우저 안으로만 읽어 처리됩니다.
- 처리 결과(마크다운 노트)는 사용자가 직접 복사하거나 `.md` 파일로 저장할 때만 사용자의 기기로 나갑니다.
- 개발자나 제3자의 서버로 전송·저장되는 데이터는 없습니다.

### 3. 기기에 저장되는 정보
- 팝업 UI 설정(언어, 테마, 타임스탬프/프롬프트 토글 상태)만 `chrome.storage.local`에 저장되며 외부로 전송되지 않습니다.

### 4. 제3자 제공 및 공유
없습니다. 확장 프로그램이 접속하는 외부 주소는 YouTube 자체의 자막 요청(`https://*.youtube.com/api/timedtext`)뿐입니다.

### 5. 권한 사용
| 권한 | 사용 목적 |
|---|---|
| `storage` | UI 설정(언어, 테마, 토글) 저장 |
| `activeTab` | 현재 탭이 YouTube 영상 페이지인지 확인 |
| `scripting` | YouTube 페이지에서 자막 메타데이터 읽기 및 스크립트 주입 |
| `*.youtube.com` 호스트 권한 | YouTube 페이지의 자막 읽기 |

### 6. 아동의 개인정보
확장 프로그램은 아동을 포함한 누구의 개인정보도 수집하지 않습니다.

### 7. 변경 사항
본 방침이 바뀌면 이 문서와 스토어 등록 정보를 통해 공지합니다.

### 8. 문의
`tjdgml1000@gmail.com`

---

## English

### 1. Personal data we collect
YT Note (the “Extension”) collects no personal data. There is no sign-up, no login, no analytics, no ads and no trackers.

### 2. Where data is processed
- Captions, video title, channel name, duration and URL are read from the YouTube page you opened and processed only inside your browser.
- The result (a Markdown note) leaves your device only when you choose to copy it or save it as a `.md` file.
- No data is sent to or stored on any server operated by the developer or a third party.

### 3. Data stored on your device
- Only UI preferences (language, theme, timestamp/prompt toggles) are stored in `chrome.storage.local` on your device. They are never transmitted.

### 4. Sharing
None. The only external endpoint the Extension contacts is YouTube’s own caption endpoint (`https://*.youtube.com/api/timedtext`).

### 5. Permissions
| Permission | Purpose |
|---|---|
| `storage` | Save UI preferences |
| `activeTab` | Check that the current tab is a YouTube video page |
| `scripting` | Read caption metadata on the YouTube page and inject the content script |
| `*.youtube.com` host permission | Read captions on YouTube pages |

### 6. Children’s privacy
The Extension collects no personal data from anyone, including children.

### 7. Changes
Any change to this policy will be announced in this document and in the store listing.

### 8. Contact
`tjdgml1000@gmail.com`
