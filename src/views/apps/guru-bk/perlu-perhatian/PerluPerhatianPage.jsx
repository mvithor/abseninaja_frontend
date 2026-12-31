// Murid Perlu Perhatian portal Guru BK: hitungan dari `ringkasan`, saringan dan halaman di server, rincian per murid saat
// dibuka. Saringan disimpan di alamat halaman, kecuali nama yang dicari. `?murid=<id>` membuka rincian.
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useQuery } from '@tanstack/react-query';
import { Box, ButtonBase } from '@mui/material';
import { IconChecklist, IconClockHour4, IconFilter } from '@tabler/icons-react';
import axiosInstance from 'src/utils/axiosInstance';
import Dropdown from 'src/apps/admin-sekolah/dasbor/umum/Dropdown';
import { KETERANGAN_HARI_INI_MENUNGGU } from 'src/apps/agenda-akademik/aturanLaporanKalender';
import { useKonteksBk } from 'src/components/pemetaan-siswa/useKonteksBk';
import { useKueriPrivat } from 'src/components/jurnal-bk/useKueriPrivat';
import { BK_API, LINGKUP } from 'src/components/pemetaan-siswa/pemetaanConfig';
import HalamanBk from 'src/apps/guru-bk/tampilan/HalamanBk';
import KepalaHalamanBk from 'src/apps/guru-bk/tampilan/KepalaHalamanBk';
import InputCariBk from 'src/apps/guru-bk/tampilan/InputCariBk';
import { KeadaanKosongBk, RangkaBaris, TombolKecil } from 'src/apps/guru-bk/tampilan/potonganBk';
import { PONSEL_BK, RADIUS_TAG, gayaKartu, useToken } from 'src/apps/guru-bk/tampilan/tokenBk';
import PemilihLingkupBk from 'src/apps/guru-bk/dasbor/PemilihLingkupBk';
import GalatPanel from 'src/apps/guru-bk/dasbor/GalatPanel';
import StripSaring from 'src/apps/guru-bk/pemetaan/StripSaring';
import DaftarPerhatian from 'src/apps/guru-bk/perhatian/DaftarPerhatian';
import RincianPerhatian from 'src/apps/guru-bk/perhatian/RincianPerhatian';
import {
  ALASAN_PERHATIAN, PANJANG_CARI_MAKS, bacaSaringan, idMuridSah, paramDaftar, susunDaftar, tanggalTampil,
} from 'src/apps/guru-bk/perhatian/aturanPerhatian';

const JUDUL = 'Murid Perlu Perhatian';

const PerluPerhatianPage = () => {
  const t = useToken();
  const userId = useSelector((state) => state.user.userId);
  const [alamat, setAlamat] = useSearchParams();
  const { data: konteks } = useKonteksBk();
  const koordinator = Boolean(konteks?.is_koordinator);
  const saring = bacaSaringan(alamat, koordinator);
  const [isian, setIsian] = useState('');
  const [cari, setCari] = useState('');

  const ubah = (perubahan) => setAlamat((lama) => {
    const baru = new URLSearchParams(lama);
    Object.entries(perubahan).forEach(([k, v]) => (v ? baru.set(k, String(v)) : baru.delete(k)));
    return baru;
  }, { replace: true });
  // Saringan berubah: kembali ke halaman pertama.
  const saringUlang = (perubahan) => ubah({ halaman: '', ...perubahan });

  useEffect(() => {
    const kata = isian.trim();
    if (kata === cari) return undefined;
    const jeda = setTimeout(() => {
      setCari(kata);
      saringUlang({});
    }, 400);
    return () => clearTimeout(jeda);
    // saringUlang dibuat ulang tiap render; jeda hanya mengikuti isian.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isian, cari]);

  const params = paramDaftar(saring, cari);
  const { page: _halaman, limit: _batas, ...saringan } = params;
  const kueri = useKueriPrivat({
    kunci: ['bk-perhatian', userId, params],
    saringan: [userId, saringan],
    queryFn: async ({ signal }) => susunDaftar((await axiosInstance.get(`${BK_API}/perlu-perhatian`, { params, signal })).data),
    enabled: Boolean(konteks?.aktif),
    refetchOnWindowFocus: false,
  });
  const data = kueri.data;
  // Halaman di luar jumlahnya (alamat lama, atau data menyusut): pindah ke halaman terakhir yang ada.
  const lewat = Boolean(data) && !kueri.isPlaceholderData && saring.halaman > data.jumlahHalaman;
  useEffect(() => {
    if (lewat) ubah({ halaman: data.jumlahHalaman > 1 ? data.jumlahHalaman : '' });
    // ubah dibuat ulang tiap render; efek hanya mengikuti keadaan lewat.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lewat]);

  const semuaKelas = saring.lingkup === LINGKUP.SEMUA;
  // Kunci dan bentuk data sama dengan layar Tim BK dan pencarian.
  const referensi = useQuery({
    queryKey: ['bk-referensi-kelas'],
    queryFn: async () => (await axiosInstance.get(`${BK_API}/referensi/kelas`)).data?.data || [],
    enabled: semuaKelas,
    staleTime: 60_000,
  });
  const daftarKelas = (semuaKelas ? referensi.data : konteks?.kelas) || [];
  const tanpaKelas = konteks?.kelas?.length === 0 && !semuaKelas;

  // Rincian mengikuti `?murid=`. `ke` naik tiap kali dibuka supaya tiap pembukaan mengambil data baru; `id` dipertahankan
  // selama dialog menutup supaya isinya tidak berkedip.
  const muridDibuka = idMuridSah(alamat.get('murid'));
  const [rincian, setRincian] = useState({ param: muridDibuka, id: muridDibuka, ke: 1 });
  if (muridDibuka !== rincian.param) {
    setRincian({ param: muridDibuka, id: muridDibuka ?? rincian.id, ke: muridDibuka ? rincian.ke + 1 : rincian.ke });
  }
  const bukaMurid = (id) => ubah({ murid: id });

  // Daftar yang tampil baru tersaring nama sesudah jeda cari, jadi keadaan kosong mengikuti `cari`, bukan `isian`.
  const adaSaringan = Boolean(saring.kelas || saring.alasan || cari);
  // Server mengirim `cakupan` hanya untuk satu kelas: memilih kelas tidak boleh menutupi "Belum cukup data".
  const belumCukup = Boolean(data?.cakupan.semuaKurang) && data.murid.length === 0 && !saring.alasan && !cari;
  const aturUlang = () => {
    setIsian('');
    setCari('');
    saringUlang({ kelas: '', alasan: '' });
  };

  const metrik = ALASAN_PERHATIAN.map((a) => ({
    kode: a.kode,
    label: a.label,
    nilai: data?.ringkasan[a.ringkasan] ?? '-',
    satuan: 'murid',
    keterangan: '30 hari terakhir',
  }));

  // Server yang belum memuat rutenya: halaman tetap utuh, tanpa saringan yang tidak berguna.
  const belumTersedia = kueri.gagal && kueri.error?.response?.status === 404;

  const isiDaftar = () => {
    if (kueri.memuat || lewat) return <Box role="status" aria-label="Memuat daftar murid" sx={{ p: '0 20px 20px', borderRadius: '0px' }}><RangkaBaris jumlah={5} /></Box>;
    if (kueri.gagal) {
      return (
        <GalatPanel
          judul="Daftar murid gagal dimuat"
          pesan={kueri.error?.response?.data?.msg || 'Periksa koneksi lalu coba lagi.'}
          onCobaLagi={() => kueri.refetch()}
        />
      );
    }
    if (data.murid.length === 0) {
      if (saring.halaman > 1) {
        return (
          <KeadaanKosongBk icon={IconFilter} judul="Halaman ini sudah kosong" aksiLabel="Ke halaman pertama" onAksi={() => saringUlang({})} />
        );
      }
      if (belumCukup) {
        return (
          <KeadaanKosongBk icon={IconClockHour4} judul="Belum cukup data" {...(saring.kelas && { aksiLabel: 'Atur ulang saringan', onAksi: aturUlang })}>
            Data kehadiran, tugas, dan nilai belum cukup untuk menilai siapa yang perlu perhatian.
          </KeadaanKosongBk>
        );
      }
      if (adaSaringan) {
        return (
          <KeadaanKosongBk icon={IconFilter} judul="Tidak ada murid yang cocok" aksiLabel="Atur ulang saringan" onAksi={aturUlang}>
            Tidak ada murid dengan saringan ini.
          </KeadaanKosongBk>
        );
      }
      return (
        <KeadaanKosongBk icon={IconChecklist} judul="Tidak ada murid">
          Tidak ada murid yang perlu perhatian pada rentang ini.
        </KeadaanKosongBk>
      );
    }
    return <DaftarPerhatian murid={data.murid} onBuka={bukaMurid} />;
  };

  const rentang = data?.dari && data?.sampai ? `${tanggalTampil(data.dari)} sampai ${tanggalTampil(data.sampai)}` : null;

  return (
    <HalamanBk judulPeramban={JUDUL} keterangan="Murid yang perlu perhatian Guru BK">
      <KepalaHalamanBk judul={JUDUL} sub={rentang ?? 'Kehadiran, tugas, dan nilai 30 hari terakhir'} rahasia>
        {koordinator && (
          <PemilihLingkupBk
            value={saring.lingkup}
            onChange={(v) => saringUlang({ lingkup: v === LINGKUP.SAYA ? '' : v, kelas: '' })}
          />
        )}
      </KepalaHalamanBk>

      {tanpaKelas && (
        <Box role="note" sx={{ p: '12px 16px', borderRadius: '12px', bgcolor: t.m50, color: t.t7, fontSize: 15 }}>
          Akun ini belum memiliki kelas tanggung jawab. Minta koordinator BK menugaskan kelas di menu Tim BK.
        </Box>
      )}

      {belumTersedia ? (
        <Box component="section" sx={gayaKartu(t)}>
          <KeadaanKosongBk icon={IconClockHour4} judul="Belum tersedia">
            Daftar murid perlu perhatian belum dapat ditampilkan.
          </KeadaanKosongBk>
        </Box>
      ) : (
        <>
          {data?.hariIniMenunggu && <Box role="note" sx={{ fontSize: 15, color: t.t5 }}>{KETERANGAN_HARI_INI_MENUNGGU}</Box>}

          {!kueri.gagal && (
            <StripSaring
              metrik={metrik}
              isLoading={kueri.memuat}
              nilaiAktif={saring.alasan}
              onPilih={(alasan) => saringUlang({ alasan })}
            />
          )}

          <Box component="section" aria-label="Daftar murid" sx={{ ...gayaKartu(t), p: 0, overflow: 'hidden' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '10px', p: '16px 20px', borderRadius: '0px', [PONSEL_BK]: { p: '12px' } }}>
              <InputCariBk
                value={isian}
                onChange={setIsian}
                placeholder="Cari nama murid"
                maxLength={PANJANG_CARI_MAKS}
                sx={{ maxWidth: 360, [PONSEL_BK]: { flex: '1 1 100%', maxWidth: 'none' } }}
              />
              <Box sx={{ flex: '0 0 200px', minWidth: 0, [PONSEL_BK]: { flex: '1 1 100%' } }}>
                <Dropdown
                  id="bk-perhatian-kelas"
                  label="Kelas"
                  teks={saring.kelas ? daftarKelas.find((k) => String(k.id) === saring.kelas)?.nama || 'Kelas terpilih' : 'Semua kelas'}
                  opsi={[
                    { nilai: '', teks: 'Semua kelas', dipilih: !saring.kelas },
                    ...daftarKelas.map((k) => ({ nilai: String(k.id), teks: k.nama, dipilih: String(k.id) === saring.kelas })),
                  ]}
                  onPilih={(kelas) => saringUlang({ kelas })}
                  abaikanPilihUlang
                  sxTombol={{ minHeight: 44 }}
                />
              </Box>
              {(saring.kelas || saring.alasan || isian.trim()) && (
                <ButtonBase
                  onClick={aturUlang}
                  sx={{ minHeight: 44, px: '4px', borderRadius: `${RADIUS_TAG}px`, color: t.m600, font: 'inherit', fontWeight: 600, fontSize: 13 }}
                >
                  Atur ulang
                </ButtonBase>
              )}
            </Box>

            {semuaKelas && referensi.isError && (
              <Box sx={{ px: '20px', pb: '12px', fontSize: 14, color: t.t5, borderRadius: '0px' }}>
                Daftar kelas belum dapat dimuat.{' '}
                <ButtonBase onClick={() => referensi.refetch()} sx={{ color: t.m600, font: 'inherit', fontWeight: 600 }}>Coba lagi</ButtonBase>
              </Box>
            )}

            {data && !lewat && (
              <Box aria-live="polite" sx={{ p: '0 20px 12px', fontSize: 15, color: t.t5, borderRadius: '0px', [PONSEL_BK]: { px: '12px' } }}>
                {`Menampilkan ${data.murid.length} dari ${data.total} murid`}
                {data.cakupan.kurang.length > 0 && !belumCukup && `. Belum cukup data: ${data.cakupan.kurang.join(', ')}`}
              </Box>
            )}

            {isiDaftar()}

            {data && !lewat && (saring.halaman > 1 || data.jumlahHalaman > 1) && (
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px', p: '12px 20px 16px', borderTop: `1px solid ${t.garis}`, borderRadius: '0px' }}>
                <TombolKecil
                  disabled={saring.halaman <= 1 || kueri.isPlaceholderData}
                  onClick={() => ubah({ halaman: saring.halaman > 2 ? saring.halaman - 1 : '' })}
                >
                  Sebelumnya
                </TombolKecil>
                <Box component="span" sx={{ fontSize: 14, color: t.t5 }}>{`Halaman ${saring.halaman} dari ${data.jumlahHalaman}`}</Box>
                <TombolKecil
                  disabled={saring.halaman >= data.jumlahHalaman || kueri.isPlaceholderData}
                  onClick={() => ubah({ halaman: saring.halaman + 1 })}
                >
                  Berikutnya
                </TombolKecil>
              </Box>
            )}
          </Box>
        </>
      )}

      {rincian.id && !belumTersedia && (
        <RincianPerhatian
          buka={Boolean(muridDibuka)}
          id={rincian.id}
          ke={rincian.ke}
          baris={data?.murid.find((m) => m.id === rincian.id)}
          onTutup={() => ubah({ murid: '' })}
        />
      )}
    </HalamanBk>
  );
};

export default PerluPerhatianPage;
