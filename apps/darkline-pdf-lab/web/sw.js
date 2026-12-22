// The browser build's service worker, stamped by scripts/web.sh: the build's version and every
// file of it with its SHA-256. It keeps one build for offline use and brings the next without
// ever mixing the two (pwa.js is the page's side):
//   - install fetches every file, checks each against its SHA-256 (a file the server has moved on
//     from, a cut-short or failed download, and the install fails, leaving the build in charge as
//     it was), and only then puts them all in this build's own cache;
//   - a new build then waits: only the page's SKIP_WAITING, sent when the person picks Update now
//     and has answered for any unsaved changes, lets it take over (the first install, with no
//     build in charge, takes over at once, as the browser does);
//   - the page, app.js, app_bg.wasm and the rest are served from the cache of the build in
//     charge, never the network's newer files, so one load never mixes two builds and the app
//     starts offline;
//   - taking over deletes the older builds' caches.
// This file itself is never served from a cache, so the browser's update checks see the newest.

const VERSION = "1.1.0+77ecc572353e";
/** Every file: its path from the scope ("./" is the page), SHA-256 and type. */
const FILES = [
  {
    "path": "./",
    "sha256": "8cc8fcad1d2dd5e1a0cfe347233e3789c911c150180ee1d7d1fa313462e2416a",
    "type": "text/html; charset=utf-8"
  },
  {
    "path": "Inter-Medium.ttf",
    "sha256": "8c9adf259af2fc4de93fe23f94ff0c131c5a9df2b02cd679f53a789373d8de06",
    "type": "font/ttf"
  },
  {
    "path": "Inter-Regular.ttf",
    "sha256": "f9c9b86861308df65b1b245a3680dbfcb26fd5f8d6453e57c8c6f270aa31ceda",
    "type": "font/ttf"
  },
  {
    "path": "Inter-SemiBold.ttf",
    "sha256": "74721935ac7ddcb741df061737cd319cc9354cec7ed244a3c8fcf4574cd0ec9f",
    "type": "font/ttf"
  },
  {
    "path": "app.data",
    "sha256": "e3b87271b8d5e29dd7af1fb805a3445968183806c7bba2e567216c0fa07891aa",
    "type": "application/octet-stream"
  },
  {
    "path": "app.js",
    "sha256": "fb595dc90a0948b3f47482691fad6c6a8d43161ab2b1a89ff60a77b6b1a7bc28",
    "type": "text/javascript; charset=utf-8"
  },
  {
    "path": "apple-touch-icon.png",
    "sha256": "bfd9435e83de577f4ee14019b4e35deb6d0f940fe02f975d166d3f9e49396f09",
    "type": "image/png"
  },
  {
    "path": "assets.json",
    "sha256": "5bb02e96ae1d42f6910a2c14deff2ae86be311d080541663df20f95d2771bd9a",
    "type": "application/json"
  },
  {
    "path": "assets/DancingScript-OFL.txt",
    "sha256": "6f090277c00af96651ce6dbcc38ff1591047a3bffef486e80b6a32e8276a8201",
    "type": "application/octet-stream"
  },
  {
    "path": "assets/DancingScript.ttf",
    "sha256": "21808625578fe8d8cd10cb684be546dca077b27cd03a53a2f1ec11dc743c924c",
    "type": "font/ttf"
  },
  {
    "path": "assets/LICENSE-cmaps.txt",
    "sha256": "742665db9c8e1bc72603c6d319ca3e90b83bd6d95202f0cd4ef11068a07a9c29",
    "type": "application/octet-stream"
  },
  {
    "path": "assets/LICENSE_FOXIT",
    "sha256": "b578cdd2345840ada550bd12519533812320d5f1d21cf4c1c7e1b1b0a31c98b7",
    "type": "application/octet-stream"
  },
  {
    "path": "assets/cmaps.brotli",
    "sha256": "ddf37af521d904d5646c2fc37b2b7e912dc1b56f0d210190b61f598154758e46",
    "type": "application/octet-stream"
  },
  {
    "path": "assets/standard-fonts.bin",
    "sha256": "d21b6d16f3a061d86aecb86757d0cf93a41af4cc305e1a1e60c74bff558deb1e",
    "type": "application/octet-stream"
  },
  {
    "path": "boot.js",
    "sha256": "3cf0fa6cb12754ec9984e8a4eaee8498e5156b5fb69b0505dda3166c98ed977b",
    "type": "text/javascript; charset=utf-8"
  },
  {
    "path": "drive.js",
    "sha256": "9966d30df23f1cc3d0ef57ea67f27692723622dac268f56fee6db0c6d2d028fc",
    "type": "text/javascript; charset=utf-8"
  },
  {
    "path": "favicon.svg",
    "sha256": "0e33a3278cbf07614940ae41590dfa6b61b432adb9322673acce93a1ed272f0c",
    "type": "image/svg+xml"
  },
  {
    "path": "fonts/Caladea-Bold.ttf.z",
    "sha256": "5716a3f3b8c43cc0699e99927b805ed0629cd7a4c8605b77e6e43b6ca25e6a56",
    "type": "application/octet-stream"
  },
  {
    "path": "fonts/Caladea-BoldItalic.ttf.z",
    "sha256": "9a5b777521b0a3d7cb400d6de084e4b3d4deb38e9d56232a9d44e2e28fdb4c45",
    "type": "application/octet-stream"
  },
  {
    "path": "fonts/Caladea-Italic.ttf.z",
    "sha256": "561ac40047029f199977c36b63b417cc22bfb7ebe2e0ab64caecdac09118aaa9",
    "type": "application/octet-stream"
  },
  {
    "path": "fonts/Caladea-Regular.ttf.z",
    "sha256": "bc15e731ca80982652297ea0898bed62a5c81697404a4e6bf6942140e0fd666b",
    "type": "application/octet-stream"
  },
  {
    "path": "fonts/Carlito-Bold.ttf.z",
    "sha256": "1ffe697ecbb249cc24517163bd5e8c1b7345d897d614b2995cf05a7a1eeeaccb",
    "type": "application/octet-stream"
  },
  {
    "path": "fonts/Carlito-BoldItalic.ttf.z",
    "sha256": "9b1dcd2a4e38b5538f7d780ca97bcfbafdb065e329d6aad8e1f57d538415a643",
    "type": "application/octet-stream"
  },
  {
    "path": "fonts/Carlito-Italic.ttf.z",
    "sha256": "6547330170b43381ca77f3f12ec7a8d3e071ef06db74e0de98a97ef0a61c5b5e",
    "type": "application/octet-stream"
  },
  {
    "path": "fonts/Carlito-Regular.ttf.z",
    "sha256": "051b8040c8d7280ef9d77144d7ff1e76c57431e7e4c30814c7657cbf1436ea78",
    "type": "application/octet-stream"
  },
  {
    "path": "fonts/LICENSE-Caladea.txt",
    "sha256": "ccdab61d371d8c8683a128a92cd7d498dbdb1d37689f7cb21f1bf6b16658d213",
    "type": "application/octet-stream"
  },
  {
    "path": "fonts/LICENSE-Carlito.txt",
    "sha256": "58402f82a7c332a700294988fe7554fbb0a63a8d27ccc1ee3bbc640311990a00",
    "type": "application/octet-stream"
  },
  {
    "path": "fonts/LICENSE-Liberation.txt",
    "sha256": "93fed46019c38bbe566b479d22148e2e8a1e85ada614accb0211c37b2c61c19b",
    "type": "application/octet-stream"
  },
  {
    "path": "fonts/LiberationMono-Bold.ttf.z",
    "sha256": "f435ef2bd56ba3666c1a8760c49688e4b3d0849c6a05da236ca8ceddad6a795d",
    "type": "application/octet-stream"
  },
  {
    "path": "fonts/LiberationMono-BoldItalic.ttf.z",
    "sha256": "012d8a14d5a019375b9505bcc69574045cc6bf5d1c77d44645570790411ce62b",
    "type": "application/octet-stream"
  },
  {
    "path": "fonts/LiberationMono-Italic.ttf.z",
    "sha256": "403c8e08c86e938296ccc8c6335577f52b24183b3f313591e979f6bc277e8023",
    "type": "application/octet-stream"
  },
  {
    "path": "fonts/LiberationMono-Regular.ttf.z",
    "sha256": "d9bd168a2fe60b2c9b28bff338bcdd75d7937c2cee1a156ffe4718829385dd79",
    "type": "application/octet-stream"
  },
  {
    "path": "fonts/LiberationSans-Bold.ttf.z",
    "sha256": "8a772e812f703e659f0419af2f4e572110ba19771fa763e0fad218703a906154",
    "type": "application/octet-stream"
  },
  {
    "path": "fonts/LiberationSans-BoldItalic.ttf.z",
    "sha256": "a0d4df222ca17e5de78d419043ca1bc28a2ca49a892cbc3bdd2af2b831708200",
    "type": "application/octet-stream"
  },
  {
    "path": "fonts/LiberationSans-Italic.ttf.z",
    "sha256": "82ce8350fed61919d9e364ae3451bfe81115181a52c0fc869e54beae0f6623b5",
    "type": "application/octet-stream"
  },
  {
    "path": "fonts/LiberationSans-Regular.ttf.z",
    "sha256": "41e0a9e777be185096df1abff8295f4287a32e3c287b9a5c296a60236925b002",
    "type": "application/octet-stream"
  },
  {
    "path": "fonts/LiberationSerif-Bold.ttf.z",
    "sha256": "603ae85edda57db3f9c50923f19b5c325b5634bf403b71f9587f72d55fe903fd",
    "type": "application/octet-stream"
  },
  {
    "path": "fonts/LiberationSerif-BoldItalic.ttf.z",
    "sha256": "324356e0655a6a86545e8ebfc2c8d0070fc8d7c4ef39cbcb676d853e908f10d3",
    "type": "application/octet-stream"
  },
  {
    "path": "fonts/LiberationSerif-Italic.ttf.z",
    "sha256": "d3f77ac409bf599529935e02d278bc0c8535f77301b491cc9ed53a4dc7202fc4",
    "type": "application/octet-stream"
  },
  {
    "path": "fonts/LiberationSerif-Regular.ttf.z",
    "sha256": "1118d0189d9b2933471e451974d8692117c68ab46688658195395be253a3470b",
    "type": "application/octet-stream"
  },
  {
    "path": "icon-16.png",
    "sha256": "f21b4991e0ed42884d8cc2d14ba1caefb375508afba16c1ca0ca1663e9ad2495",
    "type": "image/png"
  },
  {
    "path": "icon-192.png",
    "sha256": "b74551b6f7ddbc632dff2ece3071f5b67eb9f091749a2c182dac57e716994b36",
    "type": "image/png"
  },
  {
    "path": "icon-32.png",
    "sha256": "79d76392536d6da5382fe401cc8dddafb2235bb19e4c3513abe5fae0370151b6",
    "type": "image/png"
  },
  {
    "path": "icon-512.png",
    "sha256": "390fe77cf69f7e8bd6f1b7b5c77f9c05b57f448b54fee2bba0d7110187383249",
    "type": "image/png"
  },
  {
    "path": "icon-maskable-192.png",
    "sha256": "87eca0d194c65d68e04b4b8ee690e4581db1585cd4111d40d510a86034b275f0",
    "type": "image/png"
  },
  {
    "path": "icon-maskable-512.png",
    "sha256": "1053b22ca965d911625c5203557a08fc7d0d6b96ad33f7bf3eb8244e1c59f1f7",
    "type": "image/png"
  },
  {
    "path": "locales/ar.bin",
    "sha256": "75b52ecac88e9df62a700900ee115f5fc2fbc49520891e90b4bf327e9bc76dca",
    "type": "application/octet-stream"
  },
  {
    "path": "locales/de.bin",
    "sha256": "a03fe6c7d3812c6afc3073752a94f1c643a36883d3f6098eb71fe6e3d75145eb",
    "type": "application/octet-stream"
  },
  {
    "path": "locales/es.bin",
    "sha256": "037a261b80cc571dba95356985a062cbe2d2433049024bca57e19310ffe72893",
    "type": "application/octet-stream"
  },
  {
    "path": "locales/fr.bin",
    "sha256": "2f35b74c9146cabb6c38cc9752d99279da69fcb927c97a87537a6ca4d6952a73",
    "type": "application/octet-stream"
  },
  {
    "path": "locales/hi.bin",
    "sha256": "095f23532d1dacdef14829159b954c8243307264e85d36cc0ae1caeebf058a7d",
    "type": "application/octet-stream"
  },
  {
    "path": "locales/id.bin",
    "sha256": "704bd1bbf8a8cbd039f0b332cca45123ca56b66b2222fa8887552393ef8d29dd",
    "type": "application/octet-stream"
  },
  {
    "path": "locales/it.bin",
    "sha256": "05d7fe6844c67c0322127f64e7ace989e1abcdaadc2c85ddcfefad81cc2c40b2",
    "type": "application/octet-stream"
  },
  {
    "path": "locales/ja.bin",
    "sha256": "a3777d6d06af8d6ff6a7579b5fc91a40ea4e68ae89774c0075d63988d875fa17",
    "type": "application/octet-stream"
  },
  {
    "path": "locales/ko.bin",
    "sha256": "e88f9697e16fab8141d85a191700aebbfc69321d3cd5dcf60f808b2fe6a5fbe8",
    "type": "application/octet-stream"
  },
  {
    "path": "locales/pt-BR.bin",
    "sha256": "afaf38336b5d81e133a8b5fe1b3e2bf36fb6f7bfafcb1c39041a84e9b1bd270d",
    "type": "application/octet-stream"
  },
  {
    "path": "locales/ru.bin",
    "sha256": "a25bfd40e3cdbd539fbabccb35cd4715afcd22bb229966d3dfe584272afbf291",
    "type": "application/octet-stream"
  },
  {
    "path": "locales/tr.bin",
    "sha256": "1caf96c5d0bcc4dcadcbbae8c33fd8c94c4c2f6ee1185e6ad0218a850b3e802d",
    "type": "application/octet-stream"
  },
  {
    "path": "locales/zh-Hans.bin",
    "sha256": "c68e08917d6d789b34cc20343f0ec708aee745d6c2c0e29c5544dc1e1f253903",
    "type": "application/octet-stream"
  },
  {
    "path": "locales/zh-Hant.bin",
    "sha256": "36647e241f21e21ff9425dd00bc9f36b7bd16dcf17c04445c4de6c77bca68a7b",
    "type": "application/octet-stream"
  },
  {
    "path": "manifest.webmanifest",
    "sha256": "5f0c01b99aabbbd75edb69fd5e212318f7b39e0d5dba17df0fd9f1ce2ac97474",
    "type": "application/manifest+json"
  },
  {
    "path": "notice.js",
    "sha256": "c9339e21c19b2bed526ee5a09adc6297f6cacc0a1d4c7fcb506c632059f75993",
    "type": "text/javascript; charset=utf-8"
  },
  {
    "path": "pwa.js",
    "sha256": "188dc3650425f3b356f3c7f47bb0837545baad2c0c4bad3cf50adb9b19d8209c",
    "type": "text/javascript; charset=utf-8"
  },
  {
    "path": "snippets/reader-desktop-62a4ba41f3d37cca/inline0.js",
    "sha256": "88db035e07d3f8007fcecd6ca7fac279cc8e76bcc2d8c1c9c806c304fb265618",
    "type": "text/javascript; charset=utf-8"
  },
  {
    "path": "snippets/reader-desktop-62a4ba41f3d37cca/inline1.js",
    "sha256": "0007751e533f703fbda83c7292d08373aa281be76d7f6830b671d9c518644a24",
    "type": "text/javascript; charset=utf-8"
  },
  {
    "path": "snippets/reader-desktop-62a4ba41f3d37cca/inline2.js",
    "sha256": "c74e81a487cf6f6f8b1c49cab784b34c4d1c8518f22b299da12956b1a40c9036",
    "type": "text/javascript; charset=utf-8"
  },
  {
    "path": "snippets/reader-desktop-62a4ba41f3d37cca/inline3.js",
    "sha256": "060a1045428c23ff5dd3deb7b15bdb517c3f9442c9193a390f2acdca1299a527",
    "type": "text/javascript; charset=utf-8"
  },
  {
    "path": "snippets/reader-desktop-62a4ba41f3d37cca/inline4.js",
    "sha256": "15b64877f6655d09f8234b085faabf96ecb4f6a91e26ca459a6dfa9f3c2ca4c2",
    "type": "text/javascript; charset=utf-8"
  },
  {
    "path": "snippets/reader-desktop-62a4ba41f3d37cca/inline5.js",
    "sha256": "b03fb06b48ab4f1c7d4a829905e0f59bbc33ec1cd4155cdf70cb9f878bf0fd4a",
    "type": "text/javascript; charset=utf-8"
  },
  {
    "path": "snippets/reader-desktop-62a4ba41f3d37cca/inline6.js",
    "sha256": "442441eed4065cd0c70184d32df5b80544805f393c55bb86163a57817c1b2f9f",
    "type": "text/javascript; charset=utf-8"
  },
  {
    "path": "snippets/reader-i18n-cf62dbe9679c1b72/inline0.js",
    "sha256": "e057da852dc9d0b2fcd969390cc025a290ff644d6081f0fd78ee9fbc168b4581",
    "type": "text/javascript; charset=utf-8"
  },
  {
    "path": "snippets/reader-js-8533d77123e11963/inline0.js",
    "sha256": "d9774c44b35f9845c47396722d1ed364aa659bb370af3652ba31b928023b8c74",
    "type": "text/javascript; charset=utf-8"
  },
  {
    "path": "snippets/reader-view-core-0a9ae60480331e0e/inline0.js",
    "sha256": "1463496e46ba98434c61b8b862436f8d7a1815fb26a2eb8f283f72bac58bb3e8",
    "type": "text/javascript; charset=utf-8"
  },
  {
    "path": "snippets/rune-2a08aefe8541a981/src/platform/web/bridge.js",
    "sha256": "5f4720a0e3a85e0348ca6c962e066f4703132429dbafdb4638f65eac7553c85f",
    "type": "text/javascript; charset=utf-8"
  },
  {
    "path": "snippets/rune-2a08aefe8541a981/src/platform/web/cpu_canvas.js",
    "sha256": "22944c157af03358b4911391351dedf2188c3c8b5ca450aa9eb0ad3cbcf7b252",
    "type": "text/javascript; charset=utf-8"
  },
  {
    "path": "snippets/rune-2a08aefe8541a981/src/platform/web/health.js",
    "sha256": "dd30341f2c3e253b0c33a09076ea38d8f4f30d391f63bd0715b65a0783cca5e1",
    "type": "text/javascript; charset=utf-8"
  },
  {
    "path": "snippets/rune-2a08aefe8541a981/src/platform/web/native_surfaces.js",
    "sha256": "11083556a6d82fb1a2b64168dfdfed7f35b4657b3f954eea0e58bf3a454d505a",
    "type": "text/javascript; charset=utf-8"
  },
  {
    "path": "snippets/rune-2a08aefe8541a981/src/platform/web/pipelines.js",
    "sha256": "e6b6d1e95a21e518702c55f4032074dbfed5261dbb630f0531e3213b3d3aa5db",
    "type": "text/javascript; charset=utf-8"
  },
  {
    "path": "snippets/rune-2a08aefe8541a981/src/platform/web/platform.js",
    "sha256": "52c90fadd728ad207ba14646fab38e0b00a87660063a6227bfdb497271a2983c",
    "type": "text/javascript; charset=utf-8"
  },
  {
    "path": "snippets/rune-2a08aefe8541a981/src/platform/web/wasm_worker.js",
    "sha256": "de7a0f56dbf7c299b6fac7fb64ae2445216462526918bc30b1ac520125d98b81",
    "type": "text/javascript; charset=utf-8"
  },
  {
    "path": "snippets/rune-gpu-1b40f635d1fb848f/src/webgpu/hot.js",
    "sha256": "8fe393b5ac46635d8f80b0d4cbbd139264a2bf47cbb00c83a6446d2d9c260dd9",
    "type": "text/javascript; charset=utf-8"
  },
  {
    "path": "snippets/rune-image-ca4c6bb7ff6a68d0/src/from_url.js",
    "sha256": "7f764d4c10c3fa0e6e3eda7c4768228c6f0e891f66bb28f011043cb3d0ef93da",
    "type": "text/javascript; charset=utf-8"
  },
  {
    "path": "snippets/rune-text-b7d88d1f12cbe2ec/src/segmenter/web.js",
    "sha256": "3f68fdaf656f1a3f4e79cab36ba38bc3d9d78dfddf2a7fb32d2bfb03030873b4",
    "type": "text/javascript; charset=utf-8"
  },
  {
    "path": "snippets/rune-text-fonts-2d59b01339a5614b/src/fonts/collate/web.js",
    "sha256": "d988322f08bcd95f0255859b62b7f7cc32cd9552d26e8bc95cd0299b3c716db4",
    "type": "text/javascript; charset=utf-8"
  },
  {
    "path": "snippets/rune-text-fonts-2d59b01339a5614b/src/fonts/platform_text.js",
    "sha256": "c396511bff9301055a3ec4917d5b90c8d1ac9b4748575f5403dbb1a2b225c4b3",
    "type": "text/javascript; charset=utf-8"
  },
  {
    "path": "snippets/rune-text-raster-9c899fc6b4393b66/src/raster/browser_platform.js",
    "sha256": "09ab5fef2338b9446b014934129ec6f5aae40efc9f3d669766b97f15e0a9a6f9",
    "type": "text/javascript; charset=utf-8"
  },
  {
    "path": "snippets/rune-window-76afe33f46884a63/inline0.js",
    "sha256": "228d96a15a35e3a2a0a4e46ff0db2caf782d507b6649f0026bd1874d4372a4e2",
    "type": "text/javascript; charset=utf-8"
  },
  {
    "path": "spell.06bf3b3954bf.wasm",
    "sha256": "06bf3b3954bfc3e1cb9c308fe35df6369350efb4cb5e8cd3503945ac247a36bf",
    "type": "application/wasm"
  },
  {
    "path": "wasm/bc19c39246c16d3c7078628d81a3f9e002688fea765a83c8af955f4c2b615870/app_bg.wasm",
    "sha256": "bc19c39246c16d3c7078628d81a3f9e002688fea765a83c8af955f4c2b615870",
    "type": "application/wasm"
  }
];

const scope = new URL(self.registration.scope);
// One cache per build, named for the scope too, so another app under the same origin keeps its own.
const PREFIX = `reader-app:${scope.pathname}:`;
const CACHE = PREFIX + VERSION;
const BY_URL = new Map(FILES.map((file) => [new URL(file.path, scope).href, file]));

const hex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");

/** One file, fetched and checked. Revalidated rather than reloaded: where the browser kept what the
 *  page has just downloaded (the host answers 304), the first install takes it rather than 20 MB
 *  again. The SHA-256 is what makes it this build's; a file that isn't is fetched once more past
 *  every cache before the install gives up. */
async function fetched(url, file) {
  for (const cache of ["no-cache", "reload"]) {
    const response = await fetch(url, { cache, credentials: "same-origin" });
    if (!response.ok) throw new Error(`${file.path}: ${response.status} ${response.statusText}`);
    const kept = response.clone();
    const bytes = await response.arrayBuffer();
    if (hex(await crypto.subtle.digest("SHA-256", bytes)) === file.sha256) {
      // The network's own response where it is what the build says, so Chromium keeps the code
      // it compiles from app_bg.wasm beside it in the cache (a response made here has nowhere to:
      // warm starts 117–135 ms with it, 167–205 ms without, measured in headless Chromium).
      // Otherwise one of its own: not a redirect's (the host sends index.html's address to the
      // folder's), and the type the build gives it, so app_bg.wasm still streams into the compiler.
      const type = (response.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
      if (!response.redirected && type === file.type.split(";")[0]) return kept;
      return new Response(bytes, { headers: { "content-type": file.type } });
    }
  }
  throw new Error(`${file.path} isn't build ${VERSION}'s`);
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const responses = await Promise.all([...BY_URL].map(([url, file]) => fetched(url, file)));
      const cache = await caches.open(CACHE);
      try {
        await Promise.all([...BY_URL.keys()].map((url, i) => cache.put(url, responses[i])));
      } catch (error) {
        // Don't leave a half-populated build cache behind on quota errors.
        await caches.delete(CACHE);
        throw error;
      }
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith(PREFIX) && key !== CACHE) await caches.delete(key);
      }
      // The first install takes the page that registered it, so the app works offline from its
      // first visit. A tab running an older build when a new one takes over gets it as its worker
      // anyway; pwa.js reloads only the tab that picked Update now.
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
  else if (event.data?.type === "GET_VERSION") event.ports[0]?.postMessage(VERSION);
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== scope.origin) return;
  // The build's files by their address alone: `?check=…` and the like ask for the same file.
  url.search = "";
  url.hash = "";
  let key = url.href;
  // The page, at the folder's address or as index.html; anything else in the scope is the host's.
  if (request.mode === "navigate") {
    if (key !== scope.href && key !== new URL("index.html", scope).href) return;
    key = scope.href;
  }
  if (!BY_URL.has(key)) return;
  event.respondWith(
    (async () => {
      try {
        const hit = await (await caches.open(CACHE)).match(key);
        if (hit) return hit;
      } catch {
        // CacheStorage error (corrupt store, storage pressure): fall through to network.
      }
      // A build's cache is written whole at install; a miss means the browser evicted part or all
      // of it. Drop the remainder in parallel with the network fetch so this load does not mix
      // stale cached files from this build with live files from a newer one.
      const net = fetch(request);
      net.catch(() => {});
      await caches.delete(CACHE).catch(() => {});
      return net;
    })(),
  );
});