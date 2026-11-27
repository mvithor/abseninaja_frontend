// Tidak ada event yang keluar tanpa melewati penyusun daftar izin. SDK Sentry asli, penyaring asli, transport
// palsu: yang diperiksa jalur-jalur SDK 11 yang tidak memanggil `beforeSend` atau berjalan sesudahnya.
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as Sentry from '@sentry/react';
import { pasangKlien } from './klienSentry.js';

const UMPAN = {
  email: 'zulaikha.bocor@sekolah.sch.id', nama: 'ZulaikhaUmpanwati', nik: '3201998877665544', pin: 'PIN 847291',
};

const amplop = [];
let klien;

before(() => {
  klien = pasangKlien({
    konfigurasi: { dsn: 'https://publik@sentry.tiruan.test/1', lingkungan: 'uji' },
    izin: {},
    transport: () => ({
      send: async (isi) => { amplop.push(structuredClone(isi)); return { statusCode: 200 }; },
      flush: async () => true,
    }),
  });
  // "Kode ceroboh": data pribadi ditempelkan ke scope SDK.
  const lingkup = Sentry.getCurrentScope();
  lingkup.setUser({ email: UMPAN.email, username: UMPAN.nama });
  lingkup.setExtra('nik', UMPAN.nik);
});

beforeEach(() => { amplop.length = 0; });
after(async () => { await Sentry.close(500); });

const tunggu = () => Sentry.flush(2000);
const nihilUmpan = () => {
  const muatan = JSON.stringify(amplop);
  for (const nilai of [...Object.values(UMPAN), 'file:', '/Users/']) {
    assert.ok(!muatan.includes(nilai), `bocor: ${nilai}`);
  }
};

describe('jalur tanpa penyusun tidak mengirim apa pun', () => {
  it('penanda galat internal SDK (isInternalException melewati beforeSend)', async () => {
    Sentry.captureException(new Error(`${UMPAN.pin} ${UMPAN.nama}`), { data: { __sentry__: true } });
    await tunggu();
    assert.deepEqual(amplop, []);
  });

  it('captureEvent bertanda internal', async () => {
    Sentry.captureEvent({ message: UMPAN.nama, extra: { ...UMPAN } }, { data: { __sentry__: true } });
    await tunggu();
    assert.deepEqual(amplop, []);
  });

  it('galat sungguhan di dalam pipeline SDK, yang dilaporkan SDK sebagai event internal', async () => {
    let sekali = false;
    const lepas = Sentry.getClient().on('beforeSendEvent', () => {
      if (sekali) return;
      sekali = true;
      throw new Error(`${UMPAN.pin} ${UMPAN.email}`);
    });
    klien.kirim(new Error('galat aplikasi'), { mekanisme: 'generic', ditangani: true });
    await tunggu();
    lepas();
    assert.equal(sekali, true, 'jalur internal tidak terpicu');
    assert.deepEqual(amplop, []);
  });

  it('amplop buatan yang dikirim langsung lewat klien', async () => {
    await Sentry.getClient().sendEnvelope([
      { event_id: UMPAN.nama }, [[{ type: 'event' }, { message: UMPAN.nama, user: { email: UMPAN.email } }]],
    ]);
    await tunggu();
    assert.deepEqual(amplop, []);
  });
});

describe('yang keluar adalah susunan penyusun', () => {
  it('perubahan pada event sesudah beforeSend tidak ikut terkirim, termasuk pada kepala amplop dan sdk', async () => {
    const lepas = Sentry.getClient().on('beforeSendEvent', (event) => {
      event.extra = { ...UMPAN };
      event.user = { email: UMPAN.email };
      event.event_id = UMPAN.nik;
      event.exception.values[0].value = UMPAN.nama;
      event.sdk = { name: UMPAN.nama, version: UMPAN.nik, packages: [UMPAN] };
    });
    klien.kirim(new Error('galat aplikasi'), { mekanisme: 'generic', ditangani: true });
    await tunggu();
    lepas();
    assert.equal(amplop.length, 1);
    nihilUmpan();
  });

  it('galat biasa tetap terkirim sekali, dengan identitas SDK dan larangan menyimpulkan IP', async () => {
    klien.kirim(new TypeError('galat biasa'), { mekanisme: 'generic', ditangani: true });
    await tunggu();
    assert.equal(amplop.length, 1);
    const [kepala, [[kepalaButir, event]]] = amplop[0];
    assert.deepEqual(kepalaButir, { type: 'event' });
    assert.match(kepala.event_id, /^[0-9a-f]{32}$/);
    assert.equal(kepala.event_id, event.event_id);
    assert.deepEqual(kepala.sdk, { name: 'sentry.javascript.react', version: Sentry.SDK_VERSION });
    assert.deepEqual(event.sdk, { ...kepala.sdk, settings: { infer_ip: 'never' } });
    assert.equal(event.exception.values[0].type, 'TypeError');
    nihilUmpan();
  });

  it('lapis pertama membuang lampiran sebelum amplop disusun', async () => {
    let lampiran;
    const lepas = Sentry.getClient().on('beforeSendEvent', (_event, petunjuk) => { lampiran = petunjuk.attachments; });
    Sentry.getCurrentScope().addAttachment({ filename: 'umpan.txt', data: UMPAN.nama });
    klien.kirim(new Error('dengan lampiran'), { mekanisme: 'generic', ditangani: true });
    await tunggu();
    lepas();
    Sentry.getCurrentScope().clearAttachments();
    assert.deepEqual(lampiran, []);
  });
});
