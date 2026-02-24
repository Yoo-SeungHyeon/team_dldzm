# AI Agent Manager

AI 코드 에이전트(Claude, Codex, Gemini)를 한 곳에서 관리하고, 저장된 프롬프트를 각 에이전트에 병렬로 실행할 수 있는 데스크톱 앱입니다.

## 기술 스택

| 레이어 | 기술 |
|--------|------|
| 데스크톱 프레임워크 | [Electron](https://www.electronjs.org/) v34 |
| 런타임 | Node.js |
| Python 환경 | [uv](https://github.com/astral-sh/uv) + Python 3.12.10 |
| 데이터 저장 | `prompts.json` (로컬 파일) |

## 요구 사항

- Windows 10/11
- Node.js (npm 포함)
- [uv](https://docs.astral.sh/uv/) (`pip install uv` 또는 공식 설치)
- 사용할 AI 에이전트 CLI 중 하나 이상 설치
  - [Claude Code](https://docs.anthropic.com/ko/docs/claude-code) → `claude`
  - [OpenAI Codex CLI](https://github.com/openai/codex) → `codex`
  - [Gemini CLI](https://github.com/google-gemini/gemini-cli) → `gemini`

## 설치 및 실행

```bash
# 1. 의존성 설치
npm install

# 2. Electron 앱 실행
npm start
```

## 화면 구성

### Page 1 — 설치 확인

```
         [전체 테스트]

  gemini ──── 미확인 / 확인 중… / 설치됨 / 미설치
  claude ──── 미확인 / 확인 중… / 설치됨 / 미설치
  codex  ──── 미확인 / 확인 중… / 설치됨 / 미설치

                              [다음 →]
```

- **전체 테스트**: 세 에이전트에 대해 `{agent} --version`을 병렬로 실행해 설치 여부 확인
- 테스트 완료 후 **다음** 버튼 활성화 (설치 여부와 무관)
- 설치됨 → 초록, 미설치 → 빨강으로 표시

### Page 2 — 메인 (프롬프트 관리 + 터미널 실행)

```
┌──────────────────┬──────────────────────────────────┐
│  저장된 프롬프트   │  [프롬프트 작성 textarea]          │
│                  │                                  │
│  제목 1  [×]     │                       [저장]     │
│  제목 2  [×]     │ ─────────────────────────────    │
│  ...             │  claude  [실행]  [종료]           │
│                  │  codex   [실행]  [종료]           │
└──────────────────┴──────────────────────────────────┘
```

| 동작 | 설명 |
|------|------|
| 프롬프트 작성 후 **저장** | 사이드바에 추가 저장, textarea 초기화 |
| 사이드바 항목 클릭 | textarea에 해당 프롬프트 로드 |
| **[×]** 클릭 | 해당 프롬프트 삭제 |
| **실행** | textarea의 프롬프트를 해당 에이전트로 새 터미널에서 실행 |
| **종료** | 해당 에이전트의 가장 최근 터미널 강제 종료 |

> 동일한 에이전트의 **실행** 버튼을 여러 번 클릭하면 병렬로 여러 터미널을 실행할 수 있습니다.

## 파일 구조

```
team_dldzm/
├── main.js          # Electron Main Process (IPC, 프로세스 관리)
├── index.html       # Renderer (UI, 두 페이지 포함)
├── main.py          # Python/tkinter 초기 프로토타입 (레거시)
├── prompts.json     # 저장된 프롬프트 목록 (자동 생성)
├── package.json     # Node.js 의존성
└── pyproject.toml   # Python 프로젝트 설정 (uv)
```

## 내부 동작

### 터미널 실행 방식 (한글 인코딩 처리)

`cmd.exe`는 기본 코드페이지(CP949)로 인해 한글 인자가 잘립니다.
이를 해결하기 위해 다음 방식을 사용합니다:

1. 프롬프트를 UTF-8 임시 파일(`%TEMP%/agent_prompt_*.txt`)로 저장
2. PowerShell 스크립트 파일(`%TEMP%/agent_run_*.ps1`) 생성
3. `cmd.exe /k powershell.exe -File script.ps1` 으로 실행
   → `cmd.exe`가 콘솔 창 생성을 보장, PowerShell이 UTF-8로 프롬프트를 읽어 에이전트에 전달

### 프로세스 종료

```
taskkill /F /T /PID <cmd.exe PID>
```
`/T` 플래그로 cmd.exe의 자식 트리(PowerShell + 에이전트)를 모두 강제 종료합니다.

### 프롬프트 저장 형식

```json
[
  {
    "id": 1700000000000,
    "title": "첫 번째 줄 앞 28자...",
    "content": "전체 프롬프트 내용"
  }
]
```
