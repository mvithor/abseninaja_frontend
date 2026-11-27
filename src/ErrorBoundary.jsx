import { Component } from 'react';
import { telemetri as telemetriAplikasi } from './utils/telemetri/index.js';
import { adalahGalatMuatPotongan, cobaMuatUlangOtomatis } from './utils/telemetri/galat.js';

const PERAMBAN = {
  daring: () => navigator.onLine,
  penyimpanan: () => window.sessionStorage,
  muatUlang: () => window.location.reload(),
};

// Dipasang di luar tema dan penyedia apa pun, jadi hanya memakai elemen dan gaya bawaan peramban.
// `position: fixed` agar margin bawaan `body` (CssBaseline ikut terlepas) tidak menimbulkan gulir.
const GAYA = {
  latar: {
    position: 'fixed', inset: 0, overflow: 'auto', boxSizing: 'border-box',
    display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24,
    background: '#ffffff', color: '#1f2937', fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif", textAlign: 'center',
  },
  // `margin: auto` menjaga bagian atas tetap dapat digulir pada layar yang sangat pendek.
  isi: { maxWidth: 420, margin: 'auto' },
  tombol: {
    minHeight: 44, marginTop: 16, padding: '10px 20px', border: 0, borderRadius: 8, cursor: 'pointer',
    background: '#1d4ed8', color: '#ffffff', font: 'inherit', fontWeight: 600,
  },
};

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, potongan: false };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, potongan: adalahGalatMuatPotongan(error) };
  }

  componentDidCatch(error) {
    const { telemetri = telemetriAplikasi, peramban = PERAMBAN } = this.props;
    // Potongan bundel lama hilang sesudah rilis baru: satu muat ulang menyelesaikannya.
    if (adalahGalatMuatPotongan(error) && cobaMuatUlangOtomatis({
      daring: peramban.daring(), penyimpanan: peramban.penyimpanan, kini: Date.now(),
    })) {
      peramban.muatUlang();
      return;
    }
    telemetri.tangkap(error, { mekanisme: 'react_error_boundary', ditangani: true });
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    const { peramban = PERAMBAN } = this.props;
    return (
      <div role="alert" style={GAYA.latar}>
        <div style={GAYA.isi}>
          <h1 style={{ fontSize: 22 }}>
            {this.state.potongan ? 'Halaman gagal dimuat' : 'Terjadi kendala pada tampilan'}
          </h1>
          <p>
            {this.state.potongan
              ? 'Kemungkinan ada versi baru aplikasi atau koneksi terputus. Periksa koneksi, lalu muat ulang halaman.'
              : 'Halaman ini tidak dapat ditampilkan. Muat ulang halaman untuk melanjutkan. Bila kendala berulang, hubungi admin sekolah.'}
          </p>
          <button type="button" style={GAYA.tombol} onClick={() => peramban.muatUlang()}>
            Muat ulang halaman
          </button>
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
