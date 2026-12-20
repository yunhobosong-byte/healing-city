# 하루 시티 (Haru City)

브라우저에서 바로 하는 3D 힐링 생활 게임. 원룸에서 5000만원으로 시작해 알바·회사·주식·복권으로 돈을 벌고, 집·차·반려동물을 마련하고, 해외여행과 등산·케이블카·낚시를 즐겨요.

▶ 플레이: https://yunhobosong-byte.github.io/healing-city/

- 하루 = 실제 24분, 계절·날씨·축제
- 들어갈 수 있는 가게·건물 900곳 이상, 버스·지하철·택시·자가용
- ESC → 저장하기 / 설정(화질 자동·수동, 소리, 마우스 감도)

설치 없이 `index.html` 을 열면 실행됩니다 (Three.js r128).

## 클라우드 로그인 켜기 (어느 기기에서든 같은 계정으로 이어하기)

설정 전에는 계정과 저장이 **그 브라우저에만** 보관됩니다. 다른 기기로 옮길 땐 저장 슬롯의 "파일로 내보내기 / 파일 가져오기"를 쓰세요.

1. https://console.firebase.google.com 에서 프로젝트를 만듭니다 (무료 Spark 요금제).
2. **Authentication → 시작하기 → 이메일/비밀번호** 를 사용 설정합니다.
3. **Firestore Database → 데이터베이스 만들기** (프로덕션 모드) 후, **규칙** 탭에 아래를 붙여 넣고 게시합니다.
   ```
   rules_version = '2';
   service cloud.firestore {
     match /databases/{db}/documents {
       match /users/{uid}/slots/{slot} {
         allow read, write: if request.auth != null && request.auth.uid == uid;
       }
     }
   }
   ```
4. **프로젝트 설정 → 내 앱 → 웹 앱 추가** 후 나오는 `apiKey` 와 `projectId` 를 `js/cloud-config.js` 에 넣습니다 (공개돼도 되는 값입니다).
