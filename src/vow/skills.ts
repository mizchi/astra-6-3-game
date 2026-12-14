import type { Trait, Tree } from './types.ts'
export const traits: Record<
  Trait,
  [string, string, 'burst' | 'strike' | 'dash' | 'heal' | 'armor' | 'frost' | 'salvo']
> = {
  inferno: ['焚書の火', '灰葬の爆発が広がり、威力に45%を加算。', 'burst'],
  leech: ['渇いた聖杯', '刻んだ印を灰葬で燃やすたびに、印一つにつき生命を2回復。', 'heal'],
  ice: ['冬の鐘楼', '霜環の消費が20減少。凍結中の敵に与えるダメージが50%増す。', 'frost'],
  echo: ['双子の烙印', '通常攻撃が一度に二つの印を刻む。', 'strike'],
  haste: ['黒翼', '通常攻撃が25%速くなり、回避の再使用が早まる。', 'dash'],
  vigor: ['不落の城壁', '最大生命が45増え、受けるダメージが10%減る。', 'armor'],
  storm: ['極夜の渦', '霜環が周囲の雑魚を引き寄せてから凍らせる。', 'frost'],
  pyre: ['不滅の火床', '灰葬の跡に3秒間、敵を焼き続ける炎を残す。', 'burst'],
  harvest: ['魂の収穫', '残り火を一つでも起爆すると灰葬の待ち時間が3分の1になる。', 'heal'],
  lance: ['流星群', '通常攻撃が3発、三撃目は5発の追尾弾に。単体には集中。Rで近接に戻せる。', 'salvo'],
  shatter: ['砕ける星', '凍った敵に流星が当たると、周囲にも氷片が飛び散る。', 'frost'],
  mirror: ['月の鏡', '霜環で敵弾を全て消す。消せた時は灰葬を即座に再使用できる。', 'armor'],
  after: ['残影', '回避した場所に影を残す。0.5秒後に影が周囲を斬り、印を二つ刻む。', 'dash'],
  thorns: ['棘の冠', '回避の軌跡で敵を傷つけ、印を刻む。', 'dash'],
  reaper: ['最後の祈り', '見切りで反撃し回避が即回復。残り生命3割未満の敵に威力2倍。', 'burst'],
}

export const trees: Tree[] = [
  {
    name: '燼火',
    color: 'fire',
    root: 'echo',
    paths: [
      ['inferno', 'pyre'],
      ['leech', 'harvest'],
    ],
  },
  {
    name: '霜星',
    color: 'blue',
    root: 'lance',
    paths: [
      ['ice', 'shatter'],
      ['storm', 'mirror'],
    ],
  },
  {
    name: '影刃',
    color: 'violet',
    root: 'haste',
    paths: [
      ['thorns', 'after'],
      ['vigor', 'reaper'],
    ],
  },
]
// Each path needs its parent. The final vow excludes only its sibling final vow.
export function branches(learned: Trait[]) {
  return trees.flatMap((tree) => {
    const [left, right] = tree.paths
    const node = (key: Trait, parent?: Trait, rival?: Trait) => ({
      key,
      tree,
      parent,
      rival,
      state: learned.includes(key)
        ? 'learned'
        : rival && learned.includes(rival)
          ? 'sealed'
          : parent && !learned.includes(parent)
            ? 'locked'
            : 'open',
    })
    return [
      node(tree.root),
      node(left[0], tree.root),
      node(right[0], tree.root),
      node(left[1], left[0], right[1]),
      node(right[1], right[0], left[1]),
    ]
  })
}
export function options(learned: Trait[]) {
  return branches(learned)
    .filter((n) => n.state === 'open')
    .map((n) => n.key)
}
