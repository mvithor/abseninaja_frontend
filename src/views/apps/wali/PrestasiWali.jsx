import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Pagination } from '@mui/material';
import { IconDownload, IconSearch, IconTrophy } from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import { labelSemester, PESAN_KEADAAN } from 'src/components/wali-mobile/mobileConfig';
import { useSesiMobile } from 'src/components/wali-mobile/sesiMobile';
import { useJumlahPrestasi, useOpsiNilai, usePrestasi } from 'src/components/wali-mobile/useMobileWali';
import { VARIABEL } from 'src/apps/kepala-sekolah/desain/variabel';
import { JudulHalaman, KartuSesiPantau, KartuWali, KeadaanPantau, Kosong } from 'src/apps/wali/pantau/komponen';
import BilahPilihAnak from 'src/apps/wali/pantau/BilahPilihAnak';
import useAnakPilihan from 'src/apps/wali/pantau/useAnakPilihan';
import KartuPrestasi from 'src/apps/wali/prestasi/KartuPrestasi';
import Ringkasan from 'src/apps/wali/prestasi/Ringkasan';
import { DialogRincian, DialogSertifikat } from 'src/apps/wali/prestasi/RincianPrestasi';
import DialogRekap from 'src/apps/wali/prestasi/DialogRekap';
import { anakTerlibat, kataCari } from 'src/apps/wali/prestasi/dataPrestasi';
import 'src/apps/wali/dasbor/beranda.css';
import 'src/apps/wali/prestasi/prestasi.css';

const PrestasiWali = () => {
  const { status, pesan } = useSesiMobile();
  const [sp, setSp] = useSearchParams();
  const jenis = sp.get('jenis') || 'SEMUA';
  const page = Number(sp.get('page')) || 1;
  const [cari, setCari] = useState(sp.get('q') || '');
  const qTeks = sp.get('q') || '';
  // Dialog yang terbuka: { t: 'rincian' | 'sertifikat' | 'rekap', p, dariRincian }.
  const [dialog, setDialog] = useState(null);
  const ubah = (pasangan) =>
    setSp((prev) => {
      const n = new URLSearchParams(prev);
      Object.entries(pasangan).forEach(([k, v]) => (v ? n.set(k, v) : n.delete(k)));
      if (!('page' in pasangan)) n.delete('page');
      return n;
    });

  // Pencarian setelah berhenti mengetik 400 ms.
  useEffect(() => {
    const t = setTimeout(() => {
      const v = cari.trim();
      if (v === qTeks) return;
      setSp((prev) => {
        const n = new URLSearchParams(prev);
        if (v) n.set('q', v);
        else n.delete('q');
        n.delete('page');
        return n;
      });
    }, 400);
    return () => clearTimeout(t);
  }, [cari, qTeks, setSp]);

  const { daftar, pilihan, pilih, fitur, anak, tanpaAnak, galat, param } = useAnakPilihan();
  const jumlah = useJumlahPrestasi(param);
  const q = usePrestasi({ jenis, page, q: kataCari(qTeks) }, param);
  // Ringkasan butuh daftar tanpa saringan; tanpa saringan kuncinya sama dengan `q`, jadi tidak ada permintaan tambahan.
  const semua = usePrestasi({ jenis: 'SEMUA', page: 1, q: '' }, param);
  // Kelas dan semester anak terpilih (satu permintaan, sama dengan halaman Nilai). Tidak diminta di server lama.
  const qOpsi = useOpsiNilai({ ...param, aktif: param.aktif && fitur });
  const opsi = fitur ? qOpsi.data?.data : undefined;
  const subAnak = opsi
    ? [opsi.kelas?.nama_kelas, labelSemester({ semester: opsi.semester_aktif?.semester, tahun_ajaran: opsi.tahun_ajaran?.tahun_ajaran }).trim()].filter(Boolean).join(' · ')
    : '';
  // Nama yang boleh disebut: hanya anak terpilih bila server bisa memilih anak.
  const daftarAnak = (fitur ? (anak ? [anak] : []) : daftar).map((a) => a.asli);
  const total = (jumlah.data?.AKADEMIK || 0) + (jumlah.data?.NON_AKADEMIK || 0);
  const totalHal = q.data?.meta?.total_pages || 1;

  const hapusSaringan = () => {
    setCari('');
    ubah({ q: '', jenis: '' });
  };

  const gantiAnak = (id) => {
    setCari('');
    setDialog(null);
    pilih(id);
  };

  const tutup = () => setDialog(null);
  const sertifikat = (p, dariRincian) => setDialog({ t: 'sertifikat', p, dariRincian });

  return (
    <PageContainer title="Prestasi · Orang Tua / Wali" description="Prestasi anak">
      <div className="bw hal" style={VARIABEL}>
        <JudulHalaman
          judul="Prestasi"
          sub={subAnak || 'Prestasi akademik dan non-akademik pada semester berjalan.'}
          aksi={
            status === 'aktif' ? (
              <button type="button" className="btn" disabled={!total} onClick={() => setDialog({ t: 'rekap' })}>
                <IconDownload size={16} aria-hidden="true" />
                Unduh rekap
              </button>
            ) : null
          }
        />
        {status !== 'aktif' ? (
          <KartuSesiPantau sesi={status} pesan={pesan} />
        ) : galat ? (
          <KeadaanPantau query={galat}>{() => null}</KeadaanPantau>
        ) : tanpaAnak ? (
          <KartuWali><Kosong ikon={IconTrophy}>{PESAN_KEADAAN['tanpa-anak']}</Kosong></KartuWali>
        ) : (
          <>
            {fitur && <BilahPilihAnak daftar={pilihan} terpilih={param.siswaId} onPilih={gantiAnak} kelas={opsi?.kelas?.nama_kelas} />}
            <KeadaanPantau query={jumlah} ikonKosong={IconTrophy} bingkai tinggi={200}>
              {() => (
                <>
                  <Ringkasan jumlah={jumlah.data} daftar={semua.data?.data} />
                  <div className="pralat">
                    <div className="prfil" role="group" aria-label="Jenis prestasi">
                      {[
                        ['SEMUA', 'Semua', total],
                        ['AKADEMIK', 'Akademik', jumlah.data?.AKADEMIK ?? 0],
                        ['NON_AKADEMIK', 'Non-akademik', jumlah.data?.NON_AKADEMIK ?? 0],
                      ].map(([nilai, teks, n]) => (
                        <button key={nilai} type="button" aria-pressed={jenis === nilai} onClick={() => ubah({ jenis: nilai === 'SEMUA' ? '' : nilai })}>
                          {teks} <span>{n}</span>
                        </button>
                      ))}
                    </div>
                    <label className="prcari">
                      <span className="vh">Cari prestasi</span>
                      <IconSearch size={18} aria-hidden="true" />
                      <input type="search" placeholder="Cari nama lomba atau tingkat" value={cari} onChange={(e) => setCari(e.target.value)} autoComplete="off" />
                    </label>
                  </div>
                  <KeadaanPantau query={q} tinggi={300} bingkai>
                    {(d) =>
                      d.data?.length ? (
                        <>
                          <ul className="prgal" style={{ opacity: q.isPlaceholderData ? 0.6 : 1 }} aria-busy={Boolean(q.isPlaceholderData)}>
                            {d.data.map((p) => (
                              <KartuPrestasi
                                key={p.id}
                                p={p}
                                anak={daftarAnak.length > 1 ? anakTerlibat(p, daftarAnak) : []}
                                onRincian={(x) => setDialog({ t: 'rincian', p: x })}
                                onSertifikat={(x) => sertifikat(x, false)}
                              />
                            ))}
                          </ul>
                          {totalHal > 1 && (
                            <div className="prhal">
                              <Pagination count={totalHal} page={page} onChange={(_, p) => ubah({ page: p > 1 ? String(p) : '' })} shape="rounded" size="large" />
                            </div>
                          )}
                        </>
                      ) : (
                        <KartuWali>
                          {qTeks || jenis !== 'SEMUA' ? (
                            <>
                              <Kosong ikon={IconSearch} judul="Tidak ada yang cocok">Coba kata lain atau pilih Semua.</Kosong>
                              <div className="prhal">
                                <button type="button" className="btn-s" onClick={hapusSaringan}>Hapus pencarian</button>
                              </div>
                            </>
                          ) : (
                            <Kosong ikon={IconTrophy} judul="Belum ada prestasi yang tercatat">
                              Prestasi dicatat oleh sekolah. Bila ada prestasi anak yang belum muncul, sampaikan ke wali kelas.
                            </Kosong>
                          )}
                        </KartuWali>
                      )
                    }
                  </KeadaanPantau>
                </>
              )}
            </KeadaanPantau>
          </>
        )}
      </div>
      {dialog?.t === 'rincian' && <DialogRincian awal={dialog.p} anak={param} daftarAnak={daftarAnak} onTutup={tutup} onSertifikat={(p) => sertifikat(p, true)} />}
      {dialog?.t === 'sertifikat' && (
        <DialogSertifikat p={dialog.p} onTutup={tutup} onKembali={dialog.dariRincian ? () => setDialog({ t: 'rincian', p: dialog.p }) : undefined} />
      )}
      {dialog?.t === 'rekap' && <DialogRekap anak={param} daftarAnak={daftarAnak} onTutup={tutup} />}
    </PageContainer>
  );
};

export default PrestasiWali;
