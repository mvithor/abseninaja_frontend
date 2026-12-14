/**
 * DOM sangat kecil untuk uji `node:test` (tanpa jsdom dan tanpa dependensi baru), cukup agar react-dom klien dapat
 * memasang, memperbarui, dan melepas pohon komponen SUNGGUHAN. Hanya dipakai berkas `*.test.js`.
 *
 * Meniru perilaku peramban yang penting untuk fokus: `focus()` memindahkan `document.activeElement` (ditolak di dalam
 * `[hidden]`), dan melepas node yang berfokus (atau induknya) mengembalikan `activeElement` ke <body>.
 * `scrollIntoView` dicatat di `document.digulir` beserta apakah sasarannya sedang tersembunyi.
 */

const NS_HTML = 'http://www.w3.org/1999/xhtml';

class Simpul {
  constructor(jenis, dokumen) {
    this.nodeType = jenis;
    this.ownerDocument = dokumen;
    this.parentNode = null;
    this.childNodes = [];
    this.pendengar = new Map();
  }

  get firstChild() { return this.childNodes[0] ?? null; }
  get lastChild() { return this.childNodes[this.childNodes.length - 1] ?? null; }
  get nextSibling() {
    if (!this.parentNode) return null;
    const s = this.parentNode.childNodes;
    return s[s.indexOf(this) + 1] ?? null;
  }
  get previousSibling() {
    if (!this.parentNode) return null;
    const s = this.parentNode.childNodes;
    return s[s.indexOf(this) - 1] ?? null;
  }
  get isConnected() {
    let n = this;
    while (n.parentNode) n = n.parentNode;
    return n === this.ownerDocument || n.nodeType === 9;
  }

  contains(lain) {
    for (let n = lain; n; n = n.parentNode) if (n === this) return true;
    return false;
  }

  removeChild(anak) {
    const i = this.childNodes.indexOf(anak);
    if (i === -1) throw new Error('removeChild: bukan anak');
    this.childNodes.splice(i, 1);
    anak.parentNode = null;
    const dok = this.ownerDocument;
    if (dok && dok.aktif && anak.contains(dok.aktif)) dok.aktif = null;
    return anak;
  }

  appendChild(anak) { return this.insertBefore(anak, null); }

  insertBefore(anak, acuan) {
    if (anak.parentNode) anak.parentNode.removeChild(anak);
    anak.parentNode = this;
    if (acuan == null) this.childNodes.push(anak);
    else this.childNodes.splice(this.childNodes.indexOf(acuan), 0, anak);
    return anak;
  }

  addEventListener(jenis, fn, opsi) {
    const tangkap = typeof opsi === 'boolean' ? opsi : Boolean(opsi?.capture);
    const daftar = this.pendengar.get(jenis) ?? [];
    daftar.push({ fn, tangkap });
    this.pendengar.set(jenis, daftar);
  }
  removeEventListener(jenis, fn) {
    this.pendengar.set(jenis, (this.pendengar.get(jenis) ?? []).filter((p) => p.fn !== fn));
  }
}

class Teks extends Simpul {
  constructor(isi, dokumen) { super(3, dokumen); this.nodeValue = String(isi); this.nodeName = '#text'; }
  get data() { return this.nodeValue; }
  set data(v) { this.nodeValue = String(v); }
  get textContent() { return this.nodeValue; }
  set textContent(v) { this.nodeValue = String(v); }
}

class Elemen extends Simpul {
  constructor(tag, dokumen, ns = NS_HTML) {
    super(1, dokumen);
    this.tagName = ns === NS_HTML ? tag.toUpperCase() : tag;
    this.nodeName = this.tagName;
    this.namespaceURI = ns;
    this.atribut = new Map();
    this.style = { setProperty() {}, removeProperty() {} };
  }

  setAttribute(k, v) { this.atribut.set(k, String(v)); }
  setAttributeNS(_ns, k, v) { this.atribut.set(k, String(v)); }
  getAttribute(k) { return this.atribut.has(k) ? this.atribut.get(k) : null; }
  hasAttribute(k) { return this.atribut.has(k); }
  removeAttribute(k) { this.atribut.delete(k); }
  removeAttributeNS(_ns, k) { this.atribut.delete(k); }

  get className() { return this.getAttribute('class') ?? ''; }
  set className(v) { this.setAttribute('class', v); }
  get id() { return this.getAttribute('id') ?? ''; }

  get textContent() { return this.childNodes.map((n) => n.textContent).join(''); }
  set textContent(v) {
    this.childNodes.forEach((n) => { n.parentNode = null; });
    this.childNodes = [];
    if (v !== '' && v != null) this.appendChild(new Teks(v, this.ownerDocument));
  }

  /** Mendukung nama tag, `[data-x]`, `[data-x="nilai"]`, dan daftar berkoma, cukup untuk uji sidebar. */
  cocok(selektor) {
    return selektor.split(',').map((s) => s.trim()).some((satu) => {
      if (/^[a-z][a-z0-9]*$/.test(satu)) return this.tagName === satu.toUpperCase();
      const m = /^\[([\w-]+)(?:="([^"]*)")?\]$/.exec(satu);
      if (!m) throw new Error(`selektor tidak didukung: ${satu}`);
      return m[2] === undefined ? this.hasAttribute(m[1]) : this.getAttribute(m[1]) === m[2];
    });
  }
  matches(selektor) { return this.cocok(selektor); }
  closest(selektor) {
    for (let n = this; n && n.nodeType === 1; n = n.parentNode) if (n.cocok(selektor)) return n;
    return null;
  }
  querySelectorAll(selektor) {
    const hasil = [];
    const telusuri = (n) => n.childNodes.forEach((c) => {
      if (c.nodeType === 1) { if (c.cocok(selektor)) hasil.push(c); telusuri(c); }
    });
    telusuri(this);
    return hasil;
  }
  querySelector(selektor) { return this.querySelectorAll(selektor)[0] ?? null; }

  focus() {
    // Hanya elemen yang dapat difokuskan di peramban: tautan ber-href, tombol, atau yang bertabindex.
    const dapat = this.hasAttribute('tabindex') || (this.tagName === 'A' && this.hasAttribute('href')) || this.tagName === 'BUTTON';
    // Peramban mengabaikan fokus pada elemen `display: none`.
    if (!dapat || !this.isConnected || this.closest('[hidden]')) return;
    const dok = this.ownerDocument;
    const lama = dok.aktif;
    dok.aktif = this;
    if (lama !== this) this.picuFokus('focusin');
  }
  blur() { if (this.ownerDocument.aktif === this) this.ownerDocument.aktif = null; }

  scrollIntoView() { this.ownerDocument.digulir.push({ elemen: this, tersembunyi: Boolean(this.closest('[hidden]')) }); }
  getBoundingClientRect() { return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }; }
  get offsetHeight() { return 0; }

  /** Gelembungkan peristiwa buatan ke atas pohon; pendengar akar (React) menerima objek peristiwa polos. */
  picuFokus(jenis) {
    this.kirim({ type: jenis, bubbles: true });
  }

  kirim(peristiwa) {
    const keadaan = { dicegah: false, berhenti: false };
    const ev = {
      get defaultPrevented() { return keadaan.dicegah; },
      preventDefault() { keadaan.dicegah = true; },
      stopPropagation() { keadaan.berhenti = true; },
      timeStamp: Date.now(),
      target: this,
      ...peristiwa,
    };
    const rantai = [];
    for (let n = this; n; n = n.parentNode) rantai.push(n);
    const jalankan = (n, tangkap) => {
      if (keadaan.berhenti) return;
      (n.pendengar.get(ev.type) ?? []).filter((p) => p.tangkap === tangkap)
        .forEach((p) => p.fn(Object.assign(Object.create(ev), { currentTarget: n })));
    };
    // Tangkap dari akar ke target, lalu gelembung dari target ke akar.
    [...rantai].reverse().forEach((n) => jalankan(n, true));
    rantai.forEach((n) => jalankan(n, false));
    return ev;
  }

  /** Klik buatan: peristiwa 'click' dengan tombol kiri. */
  klik() { return this.kirim({ type: 'click', button: 0, bubbles: true, detail: 1 }); }
  tekanTombol(key) { return this.kirim({ type: 'keydown', key, bubbles: true }); }
}

class Dokumen extends Simpul {
  constructor() {
    super(9, null);
    this.ownerDocument = this;
    this.nodeName = '#document';
    this.aktif = null;
    this.digulir = [];
    this.documentElement = new Elemen('html', this);
    this.body = new Elemen('body', this);
    this.head = new Elemen('head', this);
    this.appendChild(this.documentElement);
    this.documentElement.appendChild(this.head);
    this.documentElement.appendChild(this.body);
  }

  get activeElement() { return this.aktif ?? this.body; }
  createElement(tag) { return new Elemen(tag, this); }
  createElementNS(ns, tag) { return new Elemen(tag, this, ns); }
  createTextNode(isi) { return new Teks(isi, this); }
  createComment(isi) { const c = new Teks(isi, this); c.nodeType = 8; return c; }
}

/** Memasang `document` dan `window` global tiruan lalu mengembalikan `{ dokumen, akar, lepas }`. */
export function pasangDomUji() {
  const dokumen = new Dokumen();
  class HTMLIFrameElement {}
  const jendela = {
    document: dokumen,
    HTMLIFrameElement,
    addEventListener() {},
    removeEventListener() {},
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    location: { href: 'http://uji.test/', pathname: '/', search: '', hash: '' },
  };
  dokumen.defaultView = jendela;
  const sebelum = { window: globalThis.window, document: globalThis.document };
  globalThis.window = jendela;
  globalThis.document = dokumen;
  const akar = dokumen.createElement('div');
  dokumen.body.appendChild(akar);
  let sudahLepas = false;
  return {
    dokumen,
    akar,
    /**
     * Memulihkan `window` dan `document` ke keadaan sebelum `pasangDomUji()`. Panggil per uji (afterEach), SESUDAH
     * `root.unmount()` selesai: efek pembersihan React masih membutuhkan `document`. Aman dipanggil lebih dari sekali.
     */
    lepas: () => {
      if (sudahLepas) return;
      sudahLepas = true;
      globalThis.window = sebelum.window;
      globalThis.document = sebelum.document;
      if (sebelum.window === undefined) delete globalThis.window;
      if (sebelum.document === undefined) delete globalThis.document;
    },
  };
}
