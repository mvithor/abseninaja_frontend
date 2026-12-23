import { useState } from 'react';

/**
 * Mode Ubah: server mengganti seluruh daftar murid, jadi menyimpan tanpa murid lama yang ditolak menghapus kaitannya.
 * `lama` adalah daftar asli catatan atau jadwal (kosong pada mode Tambah). Selama ada yang ditolak, simpan ditahan sampai
 * disetujui; persetujuan gugur setiap kali daftar yang ditolak berubah.
 */
export const useMuridKeluar = (lama, ditolak) => {
  const idLama = new Set((lama || []).map((s) => s.id));
  const sidik = [...idLama].filter((id) => ditolak.has(id)).sort().join(',');
  const [persetujuan, setPersetujuan] = useState({ sidik: '', setuju: false });
  if (persetujuan.sidik !== sidik) setPersetujuan({ sidik, setuju: false });
  const disetujui = persetujuan.sidik === sidik && persetujuan.setuju;
  return {
    idLama,
    jumlah: sidik ? sidik.split(',').length : 0,
    disetujui,
    perluSetuju: Boolean(sidik) && !disetujui,
    setSetuju: (setuju) => setPersetujuan({ sidik, setuju }),
  };
};
