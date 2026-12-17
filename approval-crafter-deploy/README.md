# 결의서 깎는 노인 (포털 품의서 · 협조문 자동 작성 웹앱)

## PC 설치 없이 Vercel / Netlify로 3분 만에 배포하는 방법

1. **GitHub 새 저장소(Repository) 생성**
   - GitHub에 로그인 후 우측 상단 `+` -> `New repository`를 누릅니다.
   - 저장소 이름(예: `approval-crafter`)을 입력하고 `Create repository`를 클릭합니다.
   - 화면 중간의 **`uploading an existing file`** 링크를 클릭합니다.

2. **압축 해제한 파일 업로드**
   - 이 ZIP 파일의 압축을 푼 뒤, 폴더 안의 모든 파일(`package.json`, `index.html`, `vite.config.js`, `src` 폴더 등)을 드래그해서 GitHub 화면에 올리고 `Commit changes`를 누릅니다.

3. **Vercel로 웹 주소(URL) 발급**
   - [Vercel](https://vercel.com)에 GitHub 계정으로 로그인합니다.
   - `Add New...` -> `Project`를 누르고 방금 만든 `approval-crafter` 옆의 `Import`를 클릭합니다.
   - *(선택사항)* 팀원들이 API 키를 따로 입력하지 않고 바로 쓰게 하려면 `Environment Variables`에 아래 값을 추가하세요:
     - Key: `VITE_GEMINI_API_KEY`
     - Value: `본인의 Gemini API 키`
   - **`Deploy`** 버튼을 누르면 약 1분 뒤 `https://approval-crafter.vercel.app` 형태의 접속 주소가 생성됩니다.
