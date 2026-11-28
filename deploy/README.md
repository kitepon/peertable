# peertable room の deploy 手順（image-pull 型）

[保存・回収の機能図とデータフロー](../docs/storage-lifecycle.md)は生成/受信/配備/回収と失敗後の再開を結ぶ正本。

MS-A2（`192.168.1.2` / ssh 名 `main-server`）で常駐している room サーバーの入れ替え手順。

## 自分のサーバーで使う場合

Peertableの利用・導入・テストに1PasswordのCLI・アプリ・アカウントは不要。この`deploy/`はMS-A2の運用資材で、npm配布物には含まれない。以下の認証ブローカー連携は、このホストの運営者が選んだ鍵の管理方法である。

このCompose設定が必要とするのは、書込トークンの環境変数`PEERTABLE_POST_TOKEN`。自分のホストではimageと公開ポートのIPアドレスを自分の環境に合わせ、トークンを環境変数に設定したうえで、`deploy/`から直接起動できる。

```bash
docker compose --env-file /dev/null up -d room
```

`up.sh`はMS-A2の認証ブローカー連携用なので、この起動には使わない。トークンの保管方法は運営者が選べる。公開リポジトリの`deploy/test_deploy.py`も、一時的な代替コマンドで連携を検査するため、ブローカーへの接続は不要。

## MS-A2の運用前提

**本番ホストでは build しない。** image は開発マシン（Mac）で焼き、`docker save | ssh docker load` で運んで、MS-A2 では `compose up` だけを叩く。2026-08-08 の ext4 障害で build 同居のコストが顕在化したことへの構造対処（因果は未確定だが、build と本番常駐を同じホストに置く理由は元から無い）。

- MS-A2 の `~/peertable/` は **git 管理外**。`deploy/` と `room/` がファイルとして置かれているだけで、**`git pull` は使えない**（2026-08-08 実測）
- The main-server consumer receives `PEERTABLE_POST_TOKEN` from the BellTeam authentication broker (`~/.local/bin/auth exec`, since 2026-11-26). Sakura owns the broker and the stored item; keep the application token value unchanged. The former `op.env` reference file and the 1Password items are retired.
- The acceptance probe in `deploy-room.py` (a `{}` POST that must return 400 with the real token) no longer reads the token: it runs `~/.local/bin/auth http peertable POST /<room>/messages` (base `http://192.168.1.2:18860/api`, header `X-Peertable-Token`, granted to this unit; exit 22 and the status on stderr for >= 400). The wrong-token probe (403) uses a literal non-secret string. `auth http` takes the full path under its origin (`/api/<room>/messages`; a path outside the base answers "The path leaves the key's API.", exit 2). Public-host requests carry `User-Agent: peertable-deploy/1` because Cloudflare answers 403 to the default Python-urllib agent. Verified on main-server 2026-11-28 16:05 JST: one normal deployment through `up.sh` accepted (container, image and start time unchanged, nothing deleted).
- 会話ログは named volume `peertable_room-data`。**image を入れ替えても消えない**（2026-08-08 の deploy で実証済み）
- Mac は Apple Silicon、MS-A2 は amd64。**`--platform linux/amd64` の指定が要る**

[up.sh](up.sh) unsets an inherited `OP_SERVICE_ACCOUNT_TOKEN` and shell startup variables, then invokes the host-owned `~/.local/bin/auth exec python3 ./deploy-room.py`. The broker supplies the application variable to the child. Compose receives the resolved variable and uses `--env-file /dev/null`; missing or empty application values remain errors. A broker failure prevents Compose from running. A login shell is unnecessary.

authを呼ぶのは手動の起動・入替の時だけ。作成後のDockerの`restart: unless-stopped`は保存済みの環境変数を使い、ブローカーを読み直さない。コンテナへ認証情報の取得元や設定ファイルをマウントしない。Dockerの保存済み環境にはトークンが残る。

## 手順

### 1. Mac で image を焼く

```bash
cd <peertable repo>
TAG=$(date +%Y%m%d)-$(git rev-parse --short HEAD)
docker-buildx build --platform linux/amd64 --load -t peertable-room:$TAG room/
```

imageの作成には、Homebrewで導入したstandaloneの`docker-buildx`を使う。上のコマンドと同じ入口を、試験用image・本番用imageの双方で使う。

**`--load` を明示する。** 直後に `docker save` するので、**driver 差に依存せずローカルの image store へ載せる**必要がある（`--load` = `--output=type=docker`）。付けないと build は成功しても `docker save` で image が見つからない。

タグは `日付-短sha`（例 `20260809-4605744`）。**`latest` は使わない**——どの commit が本番に居るかが分からなくなる。

Apple Siliconから本番向けimageを作る時は、上の`docker-buildx build --platform linux/amd64 --load`を使う。platformとimage storeへの読込みを、この一回のbuildで指定する。

roomのimageには`server.mjs`と、親の配送種別・healthを定義する`parent-kind.mjs`を含める。DockerfileのCOPY対象とserverのimportを照合する。親client・hook・spoolは利用端末のnpm packageが所有し、room imageへ載せない。

### 2. 運搬（registry 無し・LAN 直送）

```bash
# 開発機のbashで実行。両Python scriptを先にdeploy/へ反映する。
set -o pipefail
IMAGE_ID=$(docker image inspect --format '{{.Id}}' peertable-room:$TAG)
# ローカルtarを作らずQNAPへ受信。成功後は送信元の未参照build tagを回収する。
bash deploy/export-image.sh peertable-room:$TAG
# 受信成功後だけloadする。受信側はtar全体SHAとimage本人/全blobを照合済み。
IMAGE_KEY=${IMAGE_ID#sha256:}
ssh main-server "docker load -i /var/mnt/qnap-backups/main-server/products/peertable/images/$IMAGE_KEY.tar"
# 同IDの控えに元の別tagがある復旧でも、記録した配備tagを明示して作る。
ssh main-server "docker tag '$IMAGE_ID' 'peertable-room:$TAG'"
ssh main-server "docker images peertable-room --format '{{.Repository}}:{{.Tag}}'"   # 載ったか確認
```

**registry を使わないのは認証を増やさないため。** 将来 GHCR へ移すならこの手順だけを差し替える（`docker push ghcr.io/…` → MS-A2 で `docker compose pull`）。compose 側は `image:` を参照しているので、そのまま乗る。

### 3. compose のタグを上げて入れ替える

**repo の `deploy/compose.yaml` を「本番で今動いている image」の情報源にしない。** MS-A2 の
`~/peertable/` は git 管理外なので、compose.yaml は scp で運ぶ運用になっている。**運んだ後に
repo 側へ commit し忘れると、repo と本番が静かに食い違う。** 2026-08-10 の実測では、repo が
`20260809-d44d435` を指したまま本番は `20260809-918d660` で動いていた。ロールバック先を repo から
読んだ人は、存在しない「直前の版」へ戻そうとすることになる。

今動いている版を知りたい時は、必ず実物を見る:

```bash
ssh main-server "docker ps --filter name=peertable-room --format '{{.Image}}'"
ssh main-server "grep image: ~/peertable/deploy/compose.yaml"
```

`deploy/compose.yaml` の `image:` を新しいタグへ書き換え、MS-A2 の `~/peertable/deploy/compose.yaml` へ反映してから:

```bash
ssh main-server "cd ~/peertable/deploy && sh ./up.sh"
ssh main-server "docker ps --filter name=peertable-room --format '{{.Names}}\t{{.Status}}\t{{.Image}}'"
curl -sS -o /dev/null -w "%{http_code}\n" http://192.168.1.2:18860/api/<room>/members
```

imageや実効設定が変わる場合、この操作でroomが数秒停止する。同じimage・実効設定ならコンテナを維持できる。卓が動いている時は、**実施時刻を事前にroomへ宣言してから**実行する。オーナー在席時間帯に行う。

### 4. 公開面の確認

```bash
curl -sS -D- -o /dev/null https://peertable.kitepon.dev/api/<room>/members | grep -iE '^HTTP|access-control'
curl -sN --max-time 30 https://peertable.kitepon.dev/api/<room>/events | head -6   # event: ping が25秒以内に来るか
```

`up.sh` は下記の受入・整理を自動実行する。上の公開面確認は追加の観測にも使える。

## room imageの信頼ストア更新

`room/Dockerfile`は公式Node 24.22.1 / Alpine 3.24のimage digestを固定し、公式のCA packageとbundleを20261020-r0以上へ更新する。build時にOSの束とNode同梱ストアの両方を照合し、emSign ECC Root CA G3とAAA Certificate Servicesの不在、emSign Root CA G1の保持を確認する。TLSの検証設定は変更しない。

基底を更新する時は公式indexと対象platformのmanifestを保存し、実Node版・CA package版・両ストアを候補imageで確認する。通常API、認証、SQLiteの保存と再起動後の読戻し、SSE、証明書検証を有効にした通常TLSを隔離環境で確認する。本番データや書込トークンは隔離環境へ渡さない。

候補のsource commit・image ID・archiveのhashと、直前の本番image・Compose・volumeを記録してから、既存の許可条件に従って反映する。反映後は稼働imageと起動時刻、両ストア、通常APIと履歴保持を確認する。戻す場合は直前imageとComposeを使い、最新データのvolumeを維持する。旧imageへ戻した場合は証明書の修正も戻るため、SEC-021の反映済みとは扱わない。

## 親配送の変更を反映する時

親配送を含むreleaseでは、`npm run verify:parent-delivery`の合格と既定ブランチへの着地を先に確認する。オーナーが実機受入の完了前に公開を指示した対象だけは、[公開裁定](../rag/parent-delivery/release-decision.json)のversion・runtime一致を確認して進め、未確認を合格に変更しない。roomの親`parent_receiver`、宛先別`unknown` receiptとhealth、UTF-8本文保存はサーバー側の契約であり、clientの導入だけで本番反映済みとしない。roomの入替と公開API確認を済ませてから、利用端末へregistry版をglobal installし、同じ親会話へのDM・複数人宛・allの公開後smokeを行う。旧imageへ戻す時もログvolumeは保持する。

## ロールバック

**旧タグの image が MS-A2 に残っている限り、`compose.yaml` の `image:` を戻して `up -d` するだけで戻る。**

```bash
ssh main-server "docker images peertable-room --format '{{.Tag}}'"   # 戻り先が在るか **先に** 確認する
# compose.yaml の image: を旧タグへ戻して
ssh main-server "cd ~/peertable/deploy && sh ./up.sh"
```

**戻り先が無い状態で切り替えない。** 入れ替え前に必ず `docker images` を見る。MS-A2では稼働中と直前の戻し用の2世代を残し、それより古い成功済みimageは受入後の自動整理で処理する。

戻り先は日付や文書中の固定タグから選ばず、切替直前に実機で確認した稼働image tagを記録して使う。会話ログの`peertable_room-data` volumeはimage rollbackの対象にせず、そのまま保持する。旧imageが無い場合は切替を始めない。

### 認証ブローカー経由の起動を戻す時

ブローカーからの読込みと平文復旧を事前に試す。以下の`--check`は、値を表示せず、一時的な0600ファイルを生成・照合して削除する。既存`.env`があれば、その内容との一致も確認する。

```bash
ssh main-server "cd ~/peertable/deploy && env -u OP_SERVICE_ACCOUNT_TOKEN -u BASH_ENV -u ENV ~/.local/bin/auth exec python3 restore-env.py --check"
```

ブローカー導入前の起動方法へ戻す必要がある場合は、同じ値から`.env`を作り直し、従来どおりComposeを実行する。復旧スクリプトは既存`.env`を上書きせず、未設定・空・未展開の値も拒否する。

```bash
ssh main-server "cd ~/peertable/deploy && env -u OP_SERVICE_ACCOUNT_TOKEN -u BASH_ENV -u ENV ~/.local/bin/auth exec python3 restore-env.py"
ssh main-server "cd ~/peertable/deploy && docker compose up -d room"
```

復旧した`.env`はkite所有、0600。正常化後はブローカー経由の起動と同一値を確認してから削除する。平文バックアップは作らない。この復旧にはブローカーへのアクセスが必要で、ブローカー自体が利用できない場合の復旧は保証しない。移行時には稼働コンテナ・image・ログvolumeを維持する。

変更の検査は`python3 -m unittest discover -s deploy -p 'test_*.py'`と`npm run test:docs`で行う。deployの資材はnpm配布対象外なので、この変更だけではnpmの版を上げない。

## 検証用に room サーバーを立てる時の注意

deploy の前後で使い捨ての room を立てて確かめることがある。その時に2回踏まれた罠:

- **`PEERTABLE_POST_TOKEN` は「空文字」と「未設定」が別物。** server は `?? null` で見ているので、**空文字を渡すと「空文字のトークンを要求する」**状態になり、全書込が 403 になる。子プロセスへ渡さないなら `delete env.PEERTABLE_POST_TOKEN`（環境変数を空にするのではなく消す）
- **落ちた検証 server がポートを掴んだまま残ることがある。** 次に立てた server が bind に失敗しても、`stdio` を捨てていると `EADDRINUSE` が画面に出ず、**curl は「前の壊れた server」へ当たる**。測る前に `lsof -ti:<port>` で確認するか、ポート 0（OS 任せ）で起こして実ポートを受け取る

## やらないこと

- **MS-A2 で `docker compose build` を叩かない**（この手順の目的そのもの）
- `caddy` コンテナ・`room-data` volume には触らない。書込トークンの値も通常のdeployでは変更しない
- 他サービス（mmobank・bingo・root-site）は各 repo の管轄

## QNAP控えと自動整理

MS-A2の正規入口 `up.sh` は認証ブローカーが渡す環境から `deploy-room.py` を呼ぶ。同スクリプトはflockで多重配備を拒否し、直前のimageと履歴を採取、Compose起動、実image・LAN/公開API・既存履歴prefix・認証・公開SSEの受入後に必ずcleanupを実行する。初回の停止状態からの導入には使わず、既存roomの更新を対象とする。通常の在席・事前通知・許可条件は維持する。

配備元のarchiveは `export-image.sh`→`receive-image.py` でQNAPの `main-server/products/peertable/images/<image IDのsha256:以後>.tar` へ受信する。送信元の本人build tagは、受信検証成功後、同IDかつ全container無参照なら通常image rmで回収する。受信失敗・参照あり・ID変化時は元imageを保持する。KIOXIA上でのdocker saveには使わず、既存archiveから元readを10MiB/s以下にした転送を使う。受信は配備と同じlockを取り、実mountを確認してstdinを専有stageへ保存し、SHAとimage本人/タグを検証してtar/hashを確定する。成功・失敗時はstageを回収し、強制終了の残りも次の受信で回収する。既存の検証済archiveは再利用し上書きしない。旧SEC021控えの移設に限り元のpeertable-sec021タグも受け付け、配備tagとの対応は証明済の `archive_refs` に記録する。QNAPが未mountならSSDへ代替しない。整理はdocker saveを呼ばない。

検証はtar全体SHAと、従来のmanifest/config方式またはOCI index→manifest/config/layerの全descriptorのsize/SHAとタグを照合する。現用・直前・整理対象の控えが検証できるまでimageを削除しない。2世代と全参照を保持し、受入済で全image/containerから消えた旧IDのtar/hash/旧receiptを同じcleanupで回収する。accepted履歴を圧縮し固定名retention-receipt.jsonへ保存するため、世代ごとの控え/receiptも無制限には増えない。

受入成功を記録した `image-retention.json` の現用と直前1世代を保持する。削除対象は履歴にある単独peertable-roomタグだけ。同repo@同image IDのdigestは本人参照として認識するが、他者alias/digest・停止中を含む全container参照・未登録候補は保護する。曖昧な候補は保持し、参照・mount・現用を削除直前にも確認する。force、全体prune、volume削除は行わない。履歴のIDが2世代を超えていても未知候補は消さない。

受入失敗時はexit 1でpending履歴を保持し、cleanupへ進まない。復旧条件に沿って現用を確認し、受入できた版を確定してからpendingを解消する。成功後の整理失敗はexit 3、JSONのdeploymentはaccepted、cleanupはdeferredとなる。**このexit 3だけを理由にサービスを巻き戻さない。** 控え等の原因解消後は `python3 deploy-room.py --cleanup` でサービスを動かさず再試行できる。履歴を推測して編集しない。初回の同image起動など直前版が未記録の場合も削除を保留する。

QNAPには検証済み配備履歴も保存する。復旧ではarchiveのchecksumを確認しQNAPからdocker loadし、記録した直前タグをComposeへ戻し、最新volumeを保持する。稼働中の秘密値はarchiveや履歴へ記録しない。自動整理のためにサービスを再配備・停止しない。KIOXIA大量read時は事前に時刻・量を通知し、ionice idleと元readの10 MiB/s以下制限が必要（rsyncの制限だけではdocker saveの元readを制限しない）。
