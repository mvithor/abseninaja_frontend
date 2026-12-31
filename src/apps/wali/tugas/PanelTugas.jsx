// Panel rincian di samping daftar (layar lebar). Satu permintaan rincian untuk tugas yang sedang dipilih.
import PropTypes from 'prop-types';
import { IconArrowRight, IconBook, IconChartBar, IconClipboardList, IconPaperclip } from '@tabler/icons-react';
import { Fakta, GalatTugas, NilaiTugas, Pengumpulan, SeksiTugas, TagTugas } from './BagianTugas';
import { DaftarBerkas } from './BerkasTugas';
import { galatRincian, tagTugas } from './dataTugas';
import InfoTugas from './InfoTugas';
import { useRincianTugas } from './useTugasWali';

const PanelTugas = ({ t, siswaId, sekarang, zona, onPenuh }) => {
  const q = useRincianTugas(t.id, siswaId);
  const d = q.data?.data;
  const galat = !d && q.isError ? galatRincian(q.error) : null;
  return (
    <aside className="kt tkpn has-inf" aria-label={`Rincian tugas ${t.judul}`}>
      <div className="tkpn-sc">
        <div className="tkpn-h">
          <div className="tkts"><TagTugas tags={tagTugas(t, sekarang, zona)} /></div>
          <h2>{t.judul}</h2>
          <div className="sb2">{[t.offering?.mata_pelajaran, t.guru?.nama].filter(Boolean).join(' · ')}</div>
        </div>
        <Fakta t={t} zona={zona} />
        {d && (
          <>
            <SeksiTugas ikon={IconBook} judul="Instruksi">
              <p className="tkp cl3">{String(d.instruksi || '').trim() || 'Guru tidak menuliskan instruksi.'}</p>
            </SeksiTugas>
            {d.lampiran_guru?.length > 0 && (
              <SeksiTugas ikon={IconPaperclip} judul="Lampiran dari guru">
                <DaftarBerkas items={d.lampiran_guru} pemilik={d.guru?.nama ? `Lampiran dari ${d.guru.nama}` : 'Lampiran dari guru'} />
              </SeksiTugas>
            )}
            <SeksiTugas ikon={IconClipboardList} judul="Pengumpulan anak">
              <Pengumpulan t={d} sekarang={sekarang} zona={zona} />
            </SeksiTugas>
            {d.status_pengumpulan === 'DINILAI' && (
              <SeksiTugas ikon={IconChartBar} judul="Nilai"><NilaiTugas t={d} /></SeksiTugas>
            )}
          </>
        )}
        {galat && <GalatTugas judul={galat.judul} pesan={galat.pesan} onUlang={galat.ulang ? () => q.refetch() : undefined} />}
        {!d && !galat && (
          <div role="status" aria-label="Memuat rincian tugas">
            <span className="sk" style={{ height: 64 }} />
            <span className="sk" style={{ height: 96, marginTop: 14 }} />
          </div>
        )}
      </div>
      <InfoTugas jenis="panel" waktu={q.dataUpdatedAt} zona={zona} />
      <div className="tkpn-a">
        <button type="button" className="btn-s" onClick={() => onPenuh(t.id)}>
          Buka halaman penuh<IconArrowRight size={16} stroke={1.8} aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
};
PanelTugas.propTypes = {
  t: PropTypes.object.isRequired, siswaId: PropTypes.string, sekarang: PropTypes.number.isRequired, zona: PropTypes.string,
  onPenuh: PropTypes.func.isRequired,
};

export default PanelTugas;
