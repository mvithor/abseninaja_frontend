// Tes kontak resmi dan pemisahan gerbang alamat (data/kontak.js).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { susunButirHubungi } from './butirHubungi.js';

const baca = (rel) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');

const evaluasiKontak = (env) => {
  const sumber = baca('../data/kontak.js')
    .replace(/export\s+const\s+/g, 'const ')
    .replace(/import\.meta\.env/g, '__env__');
  return new Function(
    '__env__',
    `${sumber}\nreturn { KONTAK_RESMI, KONTAK_TAMPIL, CONTACT, ALAMAT_RESMI, ALAMAT_TAMPIL, ALAMAT, WA_PESAN_AWAL, waLink, mailLink };`,
  )(env);
};

describe('kontak resmi dan gerbang alamat (data/kontak.js)', () => {
  it('memakai kontak resmi WhatsApp dan email Absenin Aja', () => {
    const prod = evaluasiKontak({ DEV: false });
    assert.equal(prod.KONTAK_RESMI, true);
    assert.equal(prod.KONTAK_TAMPIL, true);
    assert.equal(prod.CONTACT.whatsappNumber, '6285789410532');
    assert.equal(prod.CONTACT.whatsappDisplay, '0857-8941-0532');
    assert.equal(prod.CONTACT.email, 'halo@abseninaja.com');
    assert.equal(prod.mailLink, 'mailto:halo@abseninaja.com');
    assert.equal(
      prod.waLink('Halo demo'),
      'https://wa.me/6285789410532?text=Halo%20demo',
    );
    assert.match(prod.waLink(), /^https:\/\/wa\.me\/6285789410532\?text=/);
  });

  it('alamat dummy dipisah dengan ALAMAT_RESMI false sehingga tidak tampil di produksi', () => {
    const prod = evaluasiKontak({ DEV: false });
    assert.equal(prod.ALAMAT_RESMI, false);
    assert.equal(prod.ALAMAT_TAMPIL, false);

    const dev = evaluasiKontak({ DEV: true });
    assert.equal(dev.ALAMAT_RESMI, false);
    assert.equal(dev.ALAMAT_TAMPIL, true);
  });

  it('keluaran butir kontak produksi tidak memuat alamat dummy dan menyertakan alamat hanya saat DEV/alamatTampil', () => {
    const prod = evaluasiKontak({ DEV: false });
    const butirProd = susunButirHubungi({
      kontakTampil: prod.KONTAK_TAMPIL,
      alamatTampil: prod.ALAMAT_TAMPIL,
      contact: prod.CONTACT,
      waHref: prod.waLink(),
      mailHref: prod.mailLink,
      alamat: prod.ALAMAT,
      ikon: { whatsapp: 'wa', email: 'mail', alamat: 'pin' },
    });
    assert.equal(butirProd.length, 2);
    assert.equal(butirProd[0].label, `WhatsApp ${prod.CONTACT.whatsappDisplay}`);
    assert.equal(butirProd[1].label, `Email ${prod.CONTACT.email}`);
    for (const item of butirProd) {
      assert.notEqual(item.label, prod.ALAMAT);
      assert.doesNotMatch(item.label, /contoh/i);
    }

    const dev = evaluasiKontak({ DEV: true });
    const butirDev = susunButirHubungi({
      kontakTampil: dev.KONTAK_TAMPIL,
      alamatTampil: dev.ALAMAT_TAMPIL,
      contact: dev.CONTACT,
      waHref: dev.waLink(),
      mailHref: dev.mailLink,
      alamat: dev.ALAMAT,
      ikon: { whatsapp: 'wa', email: 'mail', alamat: 'pin' },
    });
    assert.equal(butirDev.length, 3);
    assert.equal(butirDev[2].label, dev.ALAMAT);

    assert.deepEqual(
      susunButirHubungi({
        kontakTampil: false,
        alamatTampil: false,
        contact: prod.CONTACT,
        alamat: prod.ALAMAT,
      }),
      [],
    );

    const hubungi = baca('../pages/tentang-kami/HubungiKami.jsx');
    assert.match(
      hubungi,
      /function daftarButir\(\)\s*\{\s*return susunButirHubungi\(\{[\s\S]*kontakTampil:\s*KONTAK_TAMPIL,[\s\S]*alamatTampil:\s*ALAMAT_TAMPIL,[\s\S]*alamat:\s*ALAMAT,[\s\S]*\}\);\s*\}/,
    );
  });

  it('kartu ajakan pengganti formulir menautkan WhatsApp lewat waLink', () => {
    const form = baca('../components/FormulirKonversi.jsx');
    assert.match(form, /import\s*\{\s*waLink\s*\}\s*from\s*['"]\.\.\/data\/kontak['"]/);
    assert.match(form, /const\s+linkWa\s*=\s*waLink\(pesanWa\)/);
    assert.match(form, /href=\{linkWa\}/);
  });
});
