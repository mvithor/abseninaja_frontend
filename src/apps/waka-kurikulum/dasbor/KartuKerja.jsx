// "Perlu ditindak" (.wkerja): empat antrean dalam tab. Validasi, buka kunci, dan perlu revisi punya baris per dokumen;
// lewat tenggat per guru. Server lama tidak punya daftar lewat tenggat dan perlu revisi: keduanya dirangkum dari daftar guru.
import { useRef } from 'react';
import PropTypes from 'prop-types';
import { waktuRelatif } from 'src/components/pengaduan-bk/pengaduanConfig';
import Kartu, { TautanKartu } from '../tampilan/Kartu.jsx';
import LabelStatus from '../tampilan/LabelStatus.jsx';
import { AvatarGuru } from '../tampilan/Alat.jsx';
import { KeadaanGagal, KeadaanKosong, Rangka } from '../tampilan/Keadaan.jsx';
import { uraiGalatAntrean } from '../perangkat-ajar/PermintaanBukaKunci/antreanBukaKunci.js';
import {
  TAB_KERJA, jenisGuru, jumlahGuru, rincianTerlambat,
} from './aturanDasborWaka.js';
import { dukungPengingat } from '../pengingat/pengingat.js';
import TombolIngatkan from '../pengingat/TombolIngatkan.jsx';

const kelasMapel = (b) => [b.mapel?.nama, b.kelas?.nama].filter(Boolean).join(' ');

const Baris = ({ nama, keterangan, kutipan, kanan, kelas = '', children }) => (
  <li className={`wbr ${kelas}`.trim()}>
    <AvatarGuru nama={nama} />
    <span className="wbt">
      <b>{nama}</b>
      <span>{keterangan}</span>
      {kutipan && <em>&quot;{kutipan}&quot;</em>}
    </span>
    <span className="wbm">{kanan}</span>
    {children}
  </li>
);
Baris.propTypes = {
  nama: PropTypes.string, keterangan: PropTypes.string, kutipan: PropTypes.string, kanan: PropTypes.node,
  kelas: PropTypes.string, children: PropTypes.node,
};

/** Memuat, gagal, atau kosong; `children` hanya dipanggil bila ada baris. `jumlah` nol berarti tidak perlu meminta. */
const Panel = ({ jumlah, kueri, judulGagal, galat, kosong, children }) => {
  if (jumlah === 0) return <KeadaanKosong {...kosong} />;
  if (!kueri.data) {
    // Server tanpa rute ini: keterangan, bukan galat yang bisa dicoba lagi (sama dengan halaman Permintaan Buka Kunci).
    if (galat?.jenis === 'belum_tersedia') return <KeadaanKosong judul="Belum tersedia" teks={galat.pesan} ikon="info" />;
    if (kueri.isError || kueri.fetchStatus === 'paused') {
      return <KeadaanGagal judul={judulGagal} pesan={galat?.pesan} onUlang={() => kueri.refetch()} />;
    }
    return (
      <div className="wskl">
        <Rangka /><Rangka /><Rangka />
        <span className="vh" role="status">Memuat antrean</span>
      </div>
    );
  }
  const baris = kueri.data.baris ?? kueri.data.list;
  if (baris.length === 0) return <KeadaanKosong {...kosong} />;
  return children(baris, kueri.data.total, kueri.data);
};
Panel.propTypes = {
  jumlah: PropTypes.number, kueri: PropTypes.object.isRequired, judulGagal: PropTypes.string.isRequired,
  galat: PropTypes.shape({ jenis: PropTypes.string, pesan: PropTypes.string }),
  kosong: PropTypes.object.isRequired, children: PropTypes.func.isRequired,
};

/** Penanda bahwa daftar dipotong, dengan tautan ke halaman yang memuat semuanya. */
const Sisanya = ({ tampil, total, satuan, onBuka }) => (total > tampil ? (
  <div className="wsisa">
    <p>Menampilkan {tampil} dari {total} {satuan}.</p>
    <TautanKartu onClick={onBuka}>Semua</TautanKartu>
  </div>
) : null);
Sisanya.propTypes = {
  tampil: PropTypes.number.isRequired, total: PropTypes.number.isRequired, satuan: PropTypes.string.isRequired,
  onBuka: PropTypes.func.isRequired,
};

const Validasi = ({ jumlah, kueri, daftar, arsip, onPeriksa, onSemua }) => (
  <Panel
    jumlah={jumlah}
    kueri={kueri}
    judulGagal="Antrean validasi belum bisa dimuat"
    kosong={{ judul: 'Antrean kosong', teks: 'Semua unggahan guru sudah divalidasi.' }}
  >
    {(baris, total) => (
      <>
        <p className="wcat">Urut dari yang paling lama menunggu.</p>
        <ul className="wls">
          {baris.map((d) => {
            const singkat = daftar.find((q) => q.kode === d.jenis?.kode)?.singkat ?? d.jenis?.label;
            return (
              <Baris
                key={d.dokumen_id}
                nama={d.guru?.nama}
                keterangan={[singkat, kelasMapel(d)].filter(Boolean).join(' · ')}
                kanan={(
                  <>
                    {d.terlambat && <LabelStatus nada="l" teks="Terlambat" />}
                    {!d.terlambat && d.versi > 1 && <LabelStatus nada="b" teks={`Versi ${d.versi}`} />}
                    {d.diunggah_pada && <small>{waktuRelatif(d.diunggah_pada)}</small>}
                  </>
                )}
              >
                <button
                  type="button"
                  className="dabt lunak tetap"
                  aria-label={`${arsip ? 'Lihat' : 'Periksa'} ${d.jenis?.label} ${kelasMapel(d)} dari ${d.guru?.nama}`}
                  onClick={() => onPeriksa(d)}
                >
                  {arsip ? 'Lihat' : 'Periksa'}
                </button>
              </Baris>
            );
          })}
        </ul>
        <Sisanya tampil={baris.length} total={total} satuan="dokumen" onBuka={onSemua} />
      </>
    )}
  </Panel>
);
Validasi.propTypes = {
  jumlah: PropTypes.number, kueri: PropTypes.object.isRequired, daftar: PropTypes.array.isRequired, arsip: PropTypes.bool,
  onPeriksa: PropTypes.func.isRequired, onSemua: PropTypes.func.isRequired,
};

const BukaKunci = ({ kueri, daftar, arsip, onSetujui, onTolak, onSemua }) => (
  <Panel
    kueri={kueri}
    judulGagal="Permintaan buka kunci belum bisa dimuat"
    galat={kueri.error ? uraiGalatAntrean(kueri.error) : undefined}
    kosong={{ judul: 'Tidak ada permintaan', teks: 'Guru yang dokumennya terkunci bisa meminta dibuka kembali.' }}
  >
    {(baris, total) => (
      <>
        <ul className="wls">
          {baris.map((k) => {
            const singkat = daftar.find((q) => q.kode === k.jenis?.kode)?.singkat ?? k.jenis?.label;
            const nama = `${k.jenis?.label} ${kelasMapel(k)} dari ${k.guru?.nama}`;
            return (
              <Baris
                key={k.id}
                kelas="wkb"
                nama={k.guru?.nama}
                keterangan={[singkat, kelasMapel(k)].filter(Boolean).join(' · ')}
                kutipan={k.alasan}
                kanan={k.diminta_pada ? <small>{waktuRelatif(k.diminta_pada)}</small> : null}
              >
                <span className="wak">
                  <button type="button" className="dabt polos" aria-label={`Tolak ${nama}`} onClick={() => onTolak(k)}>Tolak</button>
                  {!arsip && (
                    <button type="button" className="dabt lunak" aria-label={`Setujui ${nama}`} onClick={() => onSetujui(k)}>Setujui</button>
                  )}
                </span>
              </Baris>
            );
          })}
        </ul>
        <Sisanya tampil={baris.length} total={total} satuan="permintaan" onBuka={onSemua} />
      </>
    )}
  </Panel>
);
BukaKunci.propTypes = {
  kueri: PropTypes.object.isRequired, daftar: PropTypes.array.isRequired, arsip: PropTypes.bool,
  onSetujui: PropTypes.func.isRequired, onTolak: PropTypes.func.isRequired, onSemua: PropTypes.func.isRequired,
};

const singkatJenis = (daftar, jenis) => daftar.find((q) => q.kode === jenis?.kode)?.singkat ?? jenis?.label;

/** Baris dari rute `lewat-tenggat`: satu guru, dokumen yang belum diunggah disebut satu per satu. */
const barisLewat = (b, { daftar, arsip, pengingat, bisaKirim, onGuru }) => {
  const guru = b.guru ?? {};
  const belum = b.belum_unggah || 0;
  const terkirim = Boolean(b.diingatkan_pada) || Boolean(pengingat?.sudahGuru(guru.id));
  const bisaIngatkan = !arsip && belum > 0 && pengingat && dukungPengingat(b) && (bisaKirim || terkirim);
  return (
    <Baris
      key={guru.id}
      nama={guru.nama}
      keterangan={(b.dokumen ?? []).map((d) => [singkatJenis(daftar, d.jenis), kelasMapel(d)].filter(Boolean).join(' ')).join(', ')
        || 'Diunggah lewat tenggat'}
      kanan={(
        <>
          {belum > 0 && <LabelStatus nada="l" teks={`${belum} belum`} />}
          {b.unggah_terlambat > 0 && <small>{b.unggah_terlambat} diunggah terlambat</small>}
        </>
      )}
    >
      {bisaIngatkan ? (
        <TombolIngatkan
          kelas="dabt lunak tetap"
          ikon=""
          label={`Ingatkan ${guru.nama}`}
          terkirim={terkirim}
          sibuk={Boolean(pengingat.sedang)}
          onKirim={() => pengingat.kirim({ guruId: guru.id, nama: guru.nama })}
        />
      ) : (
        <button type="button" className="dabt polos tetap" aria-label={`Rincian ${guru.nama}`} onClick={() => onGuru(guru.id)}>
          Rincian
        </button>
      )}
    </Baris>
  );
};

/** Baris rangkuman dari daftar guru (server lama). */
const barisLewatGuru = (g, { daftar, onGuru }) => {
  const r = rincianTerlambat(g, daftar);
  return (
    <Baris
      key={g.guru_id}
      nama={g.nama}
      keterangan={r.jenis}
      kanan={(
        <>
          {r.belum === null && <LabelStatus nada="l" teks={`${r.total} terlambat`} />}
          {r.belum > 0 && <LabelStatus nada="l" teks={`${r.belum} belum`} />}
          {r.diunggahTerlambat > 0 && <small>{r.diunggahTerlambat} diunggah terlambat</small>}
        </>
      )}
    >
      <button type="button" className="dabt polos tetap" aria-label={`Rincian ${g.nama}`} onClick={() => onGuru(g.guru_id)}>
        Rincian
      </button>
    </Baris>
  );
};

const LewatTenggat = ({ jumlah, kueri, daftar, arsip, pengingat, onGuru, onSemua }) => (
  <Panel
    jumlah={jumlah}
    kueri={kueri}
    judulGagal="Daftar lewat tenggat belum bisa dimuat"
    kosong={{ judul: 'Tidak ada yang lewat tenggat', teks: 'Semua dokumen masuk tepat waktu.' }}
  >
    {(baris, total, { rute, pengingatBisa = true }) => (
      <>
        <p className="wcat">
          {rute === 'lewat' && !arsip && pengingatBisa ? 'Dikelompokkan per guru supaya cukup satu pengingat.' : 'Dikelompokkan per guru.'}
        </p>
        <ul className="wls">
          {baris.map((b) => (rute === 'lewat'
            ? barisLewat(b, { daftar, arsip, pengingat, bisaKirim: pengingatBisa, onGuru })
            : barisLewatGuru(b, { daftar, onGuru })))}
        </ul>
        <div className="wsisa">
          <p>{total > baris.length ? `Menampilkan ${baris.length} dari ${total} guru.` : `${total} guru.`}</p>
          <TautanKartu onClick={onSemua}>Semua</TautanKartu>
        </div>
      </>
    )}
  </Panel>
);
LewatTenggat.propTypes = {
  jumlah: PropTypes.number, kueri: PropTypes.object.isRequired, daftar: PropTypes.array.isRequired, arsip: PropTypes.bool,
  pengingat: PropTypes.object, onGuru: PropTypes.func.isRequired, onSemua: PropTypes.func.isRequired,
};

const PerluRevisi = ({ jumlah, kueri, daftar, onGuru, onPeriksa, onSemua }) => (
  <Panel
    jumlah={jumlah}
    kueri={kueri}
    judulGagal="Daftar perlu revisi belum bisa dimuat"
    kosong={{ judul: 'Tidak ada yang perlu revisi', teks: 'Tidak ada dokumen yang dikembalikan ke guru.' }}
  >
    {(baris, total, { rute }) => (
      <>
        <ul className="wls">
          {baris.map((b) => (rute === 'antrean' ? (
            <Baris
              key={b.dokumen_id}
              nama={b.guru?.nama}
              keterangan={[singkatJenis(daftar, b.jenis), kelasMapel(b)].filter(Boolean).join(' · ')}
              kanan={(
                <>
                  {b.terlambat && <LabelStatus nada="l" teks="Terlambat" />}
                  {!b.terlambat && b.versi > 1 && <LabelStatus nada="b" teks={`Versi ${b.versi}`} />}
                  {b.diunggah_pada && <small>{waktuRelatif(b.diunggah_pada)}</small>}
                </>
              )}
            >
              <button
                type="button"
                className="dabt polos tetap"
                aria-label={`Lihat catatan ${b.jenis?.label} ${kelasMapel(b)} dari ${b.guru?.nama}`}
                onClick={() => onPeriksa(b)}
              >
                Lihat catatan
              </button>
            </Baris>
          ) : (
            <Baris
              key={b.guru_id}
              nama={b.nama}
              keterangan={jenisGuru(b, daftar, 'perlu_revisi')}
              kanan={<LabelStatus nada="r" teks={`${jumlahGuru(b, 'perlu_revisi')} revisi`} />}
            >
              <button type="button" className="dabt polos" aria-label={`Lihat catatan ${b.nama}`} onClick={() => onGuru(b.guru_id)}>
                Lihat catatan
              </button>
            </Baris>
          )))}
        </ul>
        <Sisanya tampil={baris.length} total={total} satuan={rute === 'antrean' ? 'dokumen' : 'guru'} onBuka={onSemua} />
      </>
    )}
  </Panel>
);
PerluRevisi.propTypes = {
  jumlah: PropTypes.number, kueri: PropTypes.object.isRequired, daftar: PropTypes.array.isRequired,
  onGuru: PropTypes.func.isRequired, onPeriksa: PropTypes.func.isRequired, onSemua: PropTypes.func.isRequired,
};

const KartuKerja = ({
  tab, onTab, ringkasan, daftar, antrean, kunci, guruLewat, guruRevisi, arsip, diperbarui, pengingat,
  onPeriksa, onSetujui, onTolak, onGuru, onBukaStatus, onBukaKunci,
}) => {
  const tombol = useRef({});
  const jumlah = {
    M: ringkasan?.menunggu_validasi ?? 0,
    K: kunci.data?.total,
    L: ringkasan?.terlambat ?? 0,
    R: ringkasan?.perlu_revisi ?? 0,
  };
  // Selama antrean buka kunci belum diketahui, jumlah keputusan tidak boleh disebut nol.
  const keputusan = jumlah.M + (jumlah.K ?? 0);
  let sub;
  if (keputusan) sub = `${keputusan} menunggu keputusan`;
  else if (jumlah.K !== undefined) sub = 'Tidak ada yang menunggu keputusan';

  const pindah = (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const i = TAB_KERJA.findIndex((t) => t.kode === tab);
    const baru = TAB_KERJA[(i + (e.key === 'ArrowRight' ? 1 : TAB_KERJA.length - 1)) % TAB_KERJA.length].kode;
    onTab(baru);
    tombol.current[baru]?.focus();
  };

  return (
    <Kartu
      judul="Perlu ditindak"
      sub={sub}
      kelas="wkerja"
      info={{
        teks: 'Pekerjaan yang menunggu: unggahan guru yang belum divalidasi, permintaan buka kunci, dokumen lewat tenggat, '
          + 'dan dokumen yang dikembalikan untuk diperbaiki. Angka di bawah judul menghitung yang butuh keputusan, yaitu '
          + 'validasi dan buka kunci.',
        sumber: 'Unggahan perangkat ajar dan permintaan guru',
        diperbarui,
      }}
    >
      <div className="wtb" role="tablist" aria-label="Jenis pekerjaan">
        {TAB_KERJA.map((t) => (
          <button
            key={t.kode}
            ref={(el) => { tombol.current[t.kode] = el; }}
            type="button"
            role="tab"
            id={`wt-${t.kode}`}
            aria-controls="wpanel"
            aria-selected={tab === t.kode}
            tabIndex={tab === t.kode ? 0 : -1}
            onClick={() => onTab(t.kode)}
            onKeyDown={pindah}
          >
            {t.label}
            <span>{jumlah[t.kode] ?? '-'}</span>
          </button>
        ))}
      </div>
      <div role="tabpanel" id="wpanel" aria-labelledby={`wt-${tab}`}>
        {tab === 'M' && (
          <Validasi
            jumlah={jumlah.M} kueri={antrean} daftar={daftar} arsip={arsip} onPeriksa={onPeriksa}
            onSemua={() => onBukaStatus('menunggu_validasi')}
          />
        )}
        {tab === 'K' && (
          <BukaKunci kueri={kunci} daftar={daftar} arsip={arsip} onSetujui={onSetujui} onTolak={onTolak} onSemua={onBukaKunci} />
        )}
        {tab === 'L' && (
          <LewatTenggat
            jumlah={jumlah.L} kueri={guruLewat} daftar={daftar} arsip={arsip} pengingat={pengingat} onGuru={onGuru}
            onSemua={() => onBukaStatus('terlambat')}
          />
        )}
        {tab === 'R' && (
          <PerluRevisi
            jumlah={jumlah.R} kueri={guruRevisi} daftar={daftar} onGuru={onGuru} onPeriksa={onPeriksa}
            onSemua={() => onBukaStatus('perlu_revisi')}
          />
        )}
      </div>
    </Kartu>
  );
};

KartuKerja.propTypes = {
  tab: PropTypes.oneOf(['M', 'K', 'L', 'R']).isRequired,
  onTab: PropTypes.func.isRequired,
  ringkasan: PropTypes.object,
  daftar: PropTypes.array.isRequired,
  antrean: PropTypes.object.isRequired,
  kunci: PropTypes.object.isRequired,
  guruLewat: PropTypes.object.isRequired,
  guruRevisi: PropTypes.object.isRequired,
  arsip: PropTypes.bool,
  diperbarui: PropTypes.string,
  pengingat: PropTypes.object,
  onPeriksa: PropTypes.func.isRequired,
  onSetujui: PropTypes.func.isRequired,
  onTolak: PropTypes.func.isRequired,
  onGuru: PropTypes.func.isRequired,
  onBukaStatus: PropTypes.func.isRequired,
  onBukaKunci: PropTypes.func.isRequired,
};

export default KartuKerja;
