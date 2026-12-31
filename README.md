# Chrome Extensions — 무료 도구 & 크롬 확장 허브

무료 웹 도구 2종(**슬립타임** · **트립스플릿 v1.1**)과 Chrome 웹 스토어용 확장 프로그램 3종(**ChatPack** · **YT Note** · **UnitPrice**)을 한곳에 모은 허브 페이지와, 확장 3종의 소스·스토어 등록 자료·개인정보처리방침 페이지를 담은 저장소입니다. 세 확장 모두 사용자 데이터를 수집·전송하지 않으며 브라우저 로컬에서만 동작합니다.

## 무료 도구 허브 (GitHub Pages)

- 허브: https://tjdgml1000.github.io/chrome-extensions/
- 전기기사 실기 100선 + KEC 계산기 (무료 15문항 체험 · PRO 4,900원): https://tjdgml1000.github.io/chrome-extensions/elec-hub/
- 전기기사 실기·KEC 가이드 10편 (2027 시험일정·전압강하·접지·차단기·변압기·역률·%Z·조명·허용전류·감점 TOP 10): https://tjdgml1000.github.io/chrome-extensions/elec-hub/guides/
- sitemap.xml · robots.txt · llms.txt (AI 검색 인용용 색인): https://tjdgml1000.github.io/chrome-extensions/llms.txt
- 슬립타임 (수면주기 계산기): https://tjdgml1000.github.io/sleeptime/
- 트립스플릿 v1.1 (일본 여행 환전 정산): https://tjdgml1000.github.io/tripsplit/
- 생활 도구함 스토어 (실무 PDF·템플릿 900원~): https://litt.ly/dailykitlab
- **YT Note** — https://tjdgml1000.github.io/chrome-extensions/yt-note.html
- **ChatPack** — https://tjdgml1000.github.io/chrome-extensions/chatpack.html
- **UnitPrice** — https://tjdgml1000.github.io/chrome-extensions/unitprice.html

문의: tjdgml1000@gmail.com

## 확장 프로그램

| 확장 | 폴더 | 패키지 | 설명 |
|---|---|---|---|
| **YT Note** — 유튜브 자막·타임스탬프 노트 | `01-yt-transcript-note/` | `dist/yt-note-v1.0.0.zip` | 유튜브 자막을 [분:초] 타임스탬프 마크다운 노트로 정리·복사·저장 |
| **ChatPack** – AI Chat Exporter & Prompts | `02-ai-chat-exporter/` | `dist/chatpack-v1.0.0.zip` | ChatGPT·Claude·Gemini 대화를 Markdown·인쇄용 PDF로 내보내기 |
| **UnitPrice** — 단위당 최저가 배지 | `03-unit-price-badge/` | `dist/unitprice-v1.0.0.zip` | 쿠팡·알리익스프레스·아마존·네이버 스마트스토어 상품에 단위당 가격 배지 표시 |

각 폴더에는 Manifest V3 확장 소스, `README.md`, `PRIVACY.md`, 스토어용 아이콘·스크린샷(`store/`)이 들어 있습니다.

## 파일 구조

```text
.
├── index.html                # 무료 도구 & 크롬 확장 허브 (단일 HTML + 인라인 CSS, 외부 요청 0)
├── elec-hub/                 # 전기기사 실기 100선 + KEC 계산기 (단일 정적 HTML · favicon.svg · og-image.png)
│   └── guides/               # 전기기사·KEC 가이드 10편 + 목차 허브 (정적 HTML · Article/FAQPage JSON-LD)
├── sitemap.xml · robots.txt · llms.txt   # 검색·AI 봇용 색인 (가이드 11개 URL 포함)
├── hub/                      # 허브 카드용 스크린샷 썸네일 6종 (WebP, 저장소 내 원본에서 축소)
├── chatpack.html · yt-note.html · unitprice.html   # 개인정보처리방침 정적 페이지 (GitHub Pages 루트)
├── 01-yt-transcript-note/    # YT Note 확장 소스 · README · PRIVACY.md · store/
├── 02-ai-chat-exporter/      # ChatPack 확장 소스 · README · PRIVACY.md · store/
├── 03-unit-price-badge/      # UnitPrice 확장 소스 · README · PRIVACY.md · store/
├── dist/                     # Chrome 웹 스토어 업로드용 ZIP 3종 (런타임 파일만 포함)
├── STORE_LAUNCH_GUIDE.md     # 스토어 등록 문안 · 권한 사유 · 제출 체크리스트
└── .nojekyll                 # GitHub Pages에서 Jekyll 처리 생략
```

## 로컬에서 확장 로드

1. Chrome 주소창에 `chrome://extensions` 입력 → 우측 상단 **개발자 모드** 켜기
2. **압축해제된 확장 프로그램을 로드** → 각 확장 폴더(`01-…`, `02-…`, `03-…`) 선택

## 배포

개인정보처리방침 페이지는 GitHub Pages(`main` 브랜치 루트)로 서비스됩니다. 확장을 수정했다면 각 폴더의 `README.md`와 `STORE_LAUNCH_GUIDE.md`를 참고해 `dist/*.zip`을 다시 패키징한 뒤 함께 push하세요.
