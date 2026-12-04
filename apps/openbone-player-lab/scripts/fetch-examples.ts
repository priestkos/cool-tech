/**
 * Fetch v0.4.13 example rigs from UXCentury/open-bone and verify SHA-256.
 */
import { createHash } from "node:crypto"
import { mkdir, writeFile } from "node:fs/promises"
import path from "node:path"

const COMMIT = "37ce9379b5b5a0720a2ef1c5b78e696ebaa1a2a2"
const BASE = `https://raw.githubusercontent.com/UXCentury/open-bone/${COMMIT}/examples`

const MANIFEST: Array<{ rel: string; sha256: string; bytes: number }> = [
  { rel: "assets/canva/LICENSE.md", sha256: "e0f5df7673dc790ab797e64f34a722f722ec28808fc2d9e8fa2f1a6890483370", bytes: 537 },
  { rel: "assets/canva/button-play.png", sha256: "3dd868232c77547f1e3375c5a90bb17cd312b09cb0d3731d59147cc83def6be4", bytes: 40940 },
  { rel: "assets/eleven/LICENSE.md", sha256: "00faa2be6e860fbbeb3cba36c27a99fd5f760c7f83817b93cfc636c9e1ec6ceb", bytes: 3958 },
  { rel: "assets/eleven/button-click.wav", sha256: "071e0a0a49896443f0a0cc2d8c1ec07347166899d41b902581a0703862982d01", bytes: 2226 },
  { rel: "assets/eleven/button-hover.wav", sha256: "460d825c8d674f0d50fa5aa44c612128831e65adc2b4523f8a3c3032b5bf850c", bytes: 51178 },
  { rel: "assets/eleven/knight-arm-upper.png", sha256: "397abd3bb187b19201e6cd80117fb308eedc9d16998df9e89047ce20c8d77139", bytes: 7360 },
  { rel: "assets/eleven/knight-bg-far.jpg", sha256: "506e08afc790838c5d68682305b8fd9182fa4810951060455c0495b8a60e5738", bytes: 184455 },
  { rel: "assets/eleven/knight-bg-ground.png", sha256: "0d91de39f4d6d2c5ad685000431bad6a965fa4c7b832360e4e2c1c252fadbe89", bytes: 99766 },
  { rel: "assets/eleven/knight-bg-mid.png", sha256: "831b7af0871403e55c4d6a66e1b0ea9e2b97f2f16e82959cb3976ac26ff1c13b", bytes: 135002 },
  { rel: "assets/eleven/knight-boot.png", sha256: "1676789d9a7cd94d7f001c45218b931878ce25e84cb15cfb033c6c05c554270f", bytes: 5609 },
  { rel: "assets/eleven/knight-cape.png", sha256: "efed2206356370e50447c9caa81a59fdd574e098bfbe3de4aba344192a17439f", bytes: 9237 },
  { rel: "assets/eleven/knight-clang.wav", sha256: "0562d8dd58a51837f69bd5e2a3540a0d1250e909eee4aa098c12726e983222bb", bytes: 64056 },
  { rel: "assets/eleven/knight-fist-inner.png", sha256: "bec6dbc5b59b8eb55544fa203319290d636fc51d679f34cb81597230f7779387", bytes: 22801 },
  { rel: "assets/eleven/knight-fist.png", sha256: "c6fe02beddef526fe1f6d222bdc18be8f7e3df3aa8976397c4d1f7b233023b38", bytes: 4875 },
  { rel: "assets/eleven/knight-forearm.png", sha256: "c5880d5a7298f62bc2eb901709bd754d0dd52a5e18c1d0ccc9901d9c06dcd60e", bytes: 5701 },
  { rel: "assets/eleven/knight-hail.wav", sha256: "bd628734ccaeb541c5b4f0dbf180ec0696a1da2fa3536d0f58e317bc6e1259c7", bytes: 107436 },
  { rel: "assets/eleven/knight-helmet.png", sha256: "b0a9c327aa9a00e3d74191d57b42e4b0225a07701e68daabcebb78e3bfb46ace", bytes: 17044 },
  { rel: "assets/eleven/knight-shield.png", sha256: "996844232b1078f43e56aeb845a42bc53c6bedc1fa717a6a220c101378c0c650", bytes: 18433 },
  { rel: "assets/eleven/knight-shin.png", sha256: "a72d2432dec76ef4aba8bff79cbe46ed62baa0c455b65d00f47b10b22d7d7222", bytes: 9764 },
  { rel: "assets/eleven/knight-step.wav", sha256: "b8ac276fda5bb6e5924c2846c999cb4f2cdf94eda9d2ae94e9677c28eb18497b", bytes: 25394 },
  { rel: "assets/eleven/knight-swoosh.wav", sha256: "2a9a8a04388aadefd2b7aaaa1b323a36d595a59f5a9cb7842f127b3efd03ce3e", bytes: 25826 },
  { rel: "assets/eleven/knight-sword.png", sha256: "0691f17e3b7068ad246efc0fbaedcf3e673fde5a049e2f2ebb84e9b687ece1db", bytes: 6057 },
  { rel: "assets/eleven/knight-thigh.png", sha256: "03507e35cf7f005fa1ea083b3eeed809e902aeec1d30e9b23b8bafceedd3457c", bytes: 6647 },
  { rel: "assets/eleven/knight-torso.png", sha256: "792d8738fd3e8d568d37c7946f6c03261b0af1dc6682a87238e4017b4f099443", bytes: 17508 },
  { rel: "assets/eleven/walker-arm-upper.png", sha256: "5032ef37c213a505ab527491e36159e9a2fec8940eddb695e53e114cfa1d169d", bytes: 25112 },
  { rel: "assets/eleven/walker-bg-far.jpg", sha256: "b35547662520ec64c3272fa0b3a3b6e0c185b63e8766423e3c357891c4dd7285", bytes: 164042 },
  { rel: "assets/eleven/walker-bg-ground.png", sha256: "dc4c6f8857e6879fec393e4aef33a4388b3ed522b0a4f546853684e4233ff499", bytes: 101353 },
  { rel: "assets/eleven/walker-bg-mid.png", sha256: "4b69364ae27dfe12c148169163bac6fb22e7d6bf7e153d54418148327f21400f", bytes: 231150 },
  { rel: "assets/eleven/walker-forearm.png", sha256: "41c6c27eb8356bb3a0ca59c1b83500c8042222f211928340c13ec0f622b5a19e", bytes: 5950 },
  { rel: "assets/eleven/walker-head.png", sha256: "a5f73ab700022a3ec5e0ae2d41dfb0888f133c0dc0585d9a35244967c1b3b568", bytes: 14979 },
  { rel: "assets/eleven/walker-jump.wav", sha256: "49b034aeb24482f5de489e4259387358c2b1b41c4d6a7c9dc5fd8c961349368f", bytes: 38470 },
  { rel: "assets/eleven/walker-land.wav", sha256: "ef9ac79101e91ebd8721ffbe7c733b29662ad238bfb72d5cdc570f02e541d3d3", bytes: 23372 },
  { rel: "assets/eleven/walker-scarf.png", sha256: "5ad978548bade3b2bc1199eddf9974038b016d7a34e7593838d30267a4ac4afd", bytes: 5741 },
  { rel: "assets/eleven/walker-shin.png", sha256: "6e8f781f6e56ed72ed49a7b12f3e1eac24958bf6045047f423884b0904e7ce84", bytes: 4852 },
  { rel: "assets/eleven/walker-shoe.png", sha256: "0482690834b5f4564b764386c85c6372dad2aafae243fa801683b5cbcead394b", bytes: 5651 },
  { rel: "assets/eleven/walker-step.wav", sha256: "2cc3863565762e0d99c8dd37bac712cfc2b46da815bff7b69d4336bfbb464240", bytes: 19970 },
  { rel: "assets/eleven/walker-thigh.png", sha256: "ae820f59c4f6ff09f5cc07463059783248d7aaa8e045d85e35c1e39d025d79e1", bytes: 5937 },
  { rel: "assets/eleven/walker-torso.png", sha256: "b12d52523a1121eb8c6515431b896c489227de221c9a48c63e30fadea7c2c499", bytes: 8307 },
  { rel: "button.obone", sha256: "e643a42b7b99b5d0597b6022f61fec26f968587fc58c319ba1b8cd42c924521f", bytes: 18499 },
  { rel: "knight.obone", sha256: "cc1b6aab79c6f22d389ca08bc87f541996cd2567d5ca7c00899ec7c9660967a6", bytes: 100245 },
  { rel: "walker.obone", sha256: "3e57b1ef5f57b9e7146da1c0bd4d41b3b6c80b48cf285335da0141ccaa353ade", bytes: 92413 },
]

const OUT = path.join(import.meta.dirname, "..", "public", "examples")

async function main() {
  let total = 0
  for (const item of MANIFEST) {
    const url = `${BASE}/${item.rel}`
    const res = await fetch(url)
    if (!res.ok) throw new Error(`Failed ${url}: ${res.status}`)
    const buf = Buffer.from(await res.arrayBuffer())
    if (buf.length !== item.bytes) {
      throw new Error(`${item.rel}: expected ${item.bytes} bytes, got ${buf.length}`)
    }
    const hash = createHash("sha256").update(buf).digest("hex")
    if (hash !== item.sha256) {
      throw new Error(`${item.rel}: sha256 mismatch got ${hash}`)
    }
    total += buf.length
    const dest = path.join(OUT, item.rel)
    await mkdir(path.dirname(dest), { recursive: true })
    await writeFile(dest, buf)
    console.log(`OK ${item.rel}`)
  }
  console.log(`Total bytes: ${total}`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})