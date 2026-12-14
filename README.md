# POWDER RUSH

**[ブラウザで遊ぶ](https://mizchi.github.io/astra-6-3-game/)** · [単体 HTML 版](https://mizchi.github.io/astra-6-3-game/PowderRush.html)

[灰燼の誓約 ｜ Vow of Cinders](https://mizchi.github.io/astra-6-3-game/vow/) は3Dハックアンドスラッシュ。[環の海 ｜ Woven Tides](https://mizchi.github.io/astra-6-3-game/isles/) では、紙飛行機の航跡から島を作れます。

オレンジの旗を抜け、雪山を滑り降りる3Dスノーボードゲーム。ジャンプ台にまっすぐ入って ↑ を押し続けると、金のリングを抜けながらダブルフリップを狙えます。

WebGL 2 対応ブラウザで `dist/PowderRush.html` を開くと、オフラインで遊べます。初回ビルドは `just install` と `just build` を実行します。Node.js 24 以上、pnpm、just を使います。

| コース | 距離 | ゴールド |
| --- | ---: | ---: |
| BLUE PEAK | 1,400 m | 32,000 点 |
| EMBER RIDGE | 1,800 m | 44,000 点 |
| NIGHTFALL | 2,200 m | 56,000 点 |

## 操作

タイトル画面の左右キーか左下の矢印でコースを選び、Enter でスタート。ライダーは自動で前に進みます。

| キー | アクション |
| --- | --- |
| ← → / A D | ターン、空中ではスピン |
| Space | ジャンプ |
| ↑ / W | 空中でバックフリップ |
| Shift | 押している間ブースト |
| Esc / P | 一時停止・再開 |
| R | リトライ |
| M | 音のオン・オフ |

スマホでは画面左の矢印でターン、右の JUMP でジャンプ。空中で JUMP を押し続けるとバックフリップ、稲妻ボタンでブーストします。

稲妻を拾うとブーストが回復します。ゲート通過、障害物のすれすれを通る「CLOSE CALL」、空中リング通過、トリックの着地で得点倍率が上がります。最大5倍。衝突するか、6.5秒間これらの技をつなげないと倍率が戻ります。ゴール時はタイムボーナスも加算します。

各コースの自己ベストとそのときの操作をブラウザ内に保存します。次の滑走で青いゴーストが同じ走りを再現し、上部の「PB」がその位置を示します。保存先はブラウザや開き方によって異なります。

## 開発

- `just dev` で開発サーバーを起動します。
- `just test` でコース攻略、ジャンプ、衝突、ゴーストの再現性を検証します。
- `just build` で型検査後に通常版と単体 HTML 版を出力します。
- `pnpm exec playwright install chromium --only-shell` の後に `just check` を実行すると、ビルドとブラウザテストを含むすべての検証が走ります。

ゲームの状態と判定は `src/game.ts` にあり、毎秒120ステップで計算します。`src/replay.ts` は入力が変化したステップだけを記録します。描画は Three.js、音楽と効果音は Web Audio で生成します。フォントと Three.js のライセンスをビルド時に同梱します。

タイトルの一枚絵は内蔵の ImageGen で生成しました。保存先は [public/cover.png](public/cover.png)。滑走中のライダー、山、木、コースはコードで生成しています。

<details>
<summary>表紙の生成プロンプト</summary>

Create spectacular original snowboard arcade video game key art, a full-bleed wide 16:9 panoramic illustration with NO TYPOGRAPHY. Professionally art directed, kinetic Japanese anime / cel-shaded sports videogame box illustration with angular graphic cut-shadows, crisp inked edges, rich painterly detail, dynamic diagonal action lines and splatters of powdered snow, saturated azure to deep cobalt gradient sky. Strong shapes, incredible sense of speed and stylish cool. Camera near the snow. IMPORTANT ASYMMETRIC COMPOSITION: reserve the entire LEFT 46 percent as calm open deep blue sky above distant lower snowy alpine ridges along the bottom. Absolutely no characters or objects in this left half, will have title added later. On the RIGHT half only, a single large stylish athletic adult snowboarder carving at high speed toward the viewer through an explosive arc of white powder, in a dynamic extreme low crouch, head near x=72% y=25%, one gloved hand skimming snow, the other arm extended for balance, and a single dramatically foreshortened snowboard sweeping diagonally across the LOWER RIGHT quadrant, nose projecting towards camera. Both boots bound sideways on the same snowboard. The rider dominates the right half. Rider wears a billowing vivid vermilion orange technical jacket with hood, dark ink navy snow pants and gloves, matte dark navy helmet, big reflective mirrored gold-orange goggles with bright glints and dark face covering, a slender ice blue turquoise scarf streaming out behind. No skin showing. Dark navy snowboard with bright orange base stripes and bold white zigzag graphic, no lettering. Blazing clear sunlight from above right, gorgeous rim lighting. Crisp jagged snow covered mountains and dark fir forests with icy periwinkle and cobalt shadows in mid distance, stylized white cloud streaks and airborne powder particles on right, streaking snow in foreground, motion. Sky stays vivid blue across top and on left behind future white title. No text, letters, logos, symbols, borders, typography, UI, watermark. Landscape, 16:9.

</details>

## 環の海 ｜ Woven Tides

**[ブラウザで遊ぶ](https://mizchi.github.io/astra-6-3-game/isles/)** · [単体 HTML 版](https://mizchi.github.io/astra-6-3-game/WovenTides.html)

ローカルでは `just dev` で起動して `/isles/` を開きます。ビルドすると `dist/isles/` とオフライン向けの `dist/WovenTides.html` ができます。

紙飛行機で光る種を囲むと、描いた輪郭がそのまま島になります。種をタップすると円を描いて飛びます。自由な形を描くには、ドラッグか WASD・矢印キーで飛んで自分の糸に戻ります。

- 岸線が交わった島はすべての種を共有します。片方を完全に内側に収めると、別の島のままです。
- 同じ種は二つで打ち消し合います。陽と葉をつなぐと琥珀の森。さらに陽をつなぐと葉だけが残り、全体が翡翠の森に変わります。
- 空の輪で離れた島をつなげます。左下の海図から途中の島をほどくと、新しいまとまりごとに種の組み合わせが変わります。
- 目標は全8種を発見し、同じ海に共存させること。図鑑の ◆ が今も残っている種類です。

Space で加速、X で飛行中の糸を切断、Z で最後の島をほどきます。V で広く見渡し、M で海図、B で図鑑、H で遊び方を開きます。

島や種は座標と海の番号から生成します。出発地点の三つの種と周囲の目印は共通で、遠くでは海域ごとに水の色や種の分布が変わります。海図で別の番号に移動でき、島と図鑑は海ごとにこのブラウザに保存されます。

### 星渡り

**[星3つで試す](https://mizchi.github.io/astra-6-3-game/isles/?stars=3)** · [星6つ](https://mizchi.github.io/astra-6-3-game/isles/?stars=6) · [星9つ](https://mizchi.github.io/astra-6-3-game/isles/?stars=9)

島をつなぐと、その上で重力が反転します。紙飛行機が上昇している間も、天井に達した後も、海の時間が止まります。島を離れると機体は降下し、時間が進みます。

1. 最初に中央の陽、左の葉、右の花を順に囲みます。左下の海図を開くと、陽の横には「★ 6」、葉と花には「★ 3」が付きます。
2. ★ を押すと、選んだ島を仮にほどきます。切り離された群島ごとに、星が3つずつ岸を巡ります。橋をほどけば複数の岸がコースになります。別の橋でつながっていれば一つのままです。
3. 最初の移動から海の時間で10秒以内に星を集めましょう。星をタップすると追尾します。WASD とドラッグでも飛べます。つながりの残った島では上空の青い星に届き、時計と星の動きが止まります。
4. 全部取ると夜の海を飛べます。図鑑で昼と夜の切り替え、最高記録の確認、練習海域の選択ができます。記録は星の数が多いほど、同数なら海の時間が短いほど上位です。

G で近くの島から星の多いコースを選びます。R で再挑戦、Esc で元の海に戻ります。星渡りでは元の島と図鑑が保たれます。実際に島を消したいときは、海図で「ほどく」を選んでください。

## 灰燼の誓約 ｜ Vow of Cinders

**[ブラウザで遊ぶ](https://mizchi.github.io/astra-6-3-game/vow/)** · [単体 HTML 版](https://mizchi.github.io/astra-6-3-game/VowOfCinders.html) · [戦闘・成長・マップの設計](docs/vow-design.md)

金冠の騎士が三つの聖堂を巡る、全9室の3DアクションRPG。

**近接は命中時に一瞬止まり、三撃目に重い手応えが入ります。** 最初の部屋をクリアして「流星群」を取ると、通常攻撃が3発・3発・5発の追尾弾に変化。敵が複数なら分散し、一体なら集中します。

斬撃で敵に印を刻みます。倒した敵の印は **6秒間** 地面に残ります。残り火の上に次の群れを誘い込み、灰葬で一斉に起爆すると、重なった爆発が同じ敵に当たります。

| 操作 | 効果 |
| --- | --- |
| WASD・矢印・地面をクリック | 移動 |
| J 長押し・敵をクリック | 接近して連斬。三撃目は回転斬り |
| K・右クリック | 灰葬。印と残り火を一斉に起爆 |
| E | 霜環。霊力を使って周囲の敵を凍らせ、印を刻む |
| Space | 回避。敵の近接攻撃に合わせると印を三つ刻む |
| Q | 聖杯。生命を47%回復 |
| R | 流星群の習得後、近接と遠隔を切り替え |
| T・M | スキルツリー・巡礼図 |
| I・Esc | 装備の確認と変更・一時停止 |

タッチ操作では画面をドラッグして移動します。右下の連斬ボタンをタップして一撃、長押しで連続攻撃。敵を一掃したら加護を選び、北の門を抜けます。門へは攻撃ボタンか J でも進めます。

加護は燼火・霜星・影刃の3系統、全15ノードから一周に8つ。各章の入口から、石棺が並ぶ墓廊か、回復の泉がある尖塔を選べます。墓廊を通るとボスの増援を封じ、尖塔を通ると弾幕が薄くなります。

聖剣・鎧・指輪の3部位に、攻撃速度・会心・撃破時の回復などがランダムに付きます。総合値の高い品を自動で装備し、控えは上位15個まで残します。各部屋の入口でブラウザに自動保存。倒れてもその部屋の入口から再挑戦できます。最終ボスを倒すと、装備とレベルを引き継いで次の周回へ進めます。

`just dev` で起動し `/vow/` を開きます。`just build` で通常版と `dist/VowOfCinders.html` を生成します。表紙は ImageGen で生成しました。戦闘中のモデル、床や建築、光、音楽と効果音はコードで生成します。戦闘判定は `src/vow/battle.ts` にあり、描画から独立して毎秒60ステップで計算します。
