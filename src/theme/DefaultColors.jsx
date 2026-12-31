const baselightTheme = {
    direction: 'ltr',
    palette: {
      primary: {
        main: '#5E5CE6',
        light: '#ECF2FF',
        dark: '#4B49C8',
        about: '#FFAB00',
        about1: '#5B72EE',
        about2: '#29B9E7',
      },
      secondary: {
        main: '#2F327D',
        light: '#E8F7FF',
        dark: '#23265E',
      },
      success: {
        main: '#0A7A66',
        light: '#E6FFFA',
        dark: '#086353',
        contrastText: '#ffffff',
      },
      info: {
        main: '#0061E0',
        light: '#EBF3FE',
        dark: '#0050B8',
        contrastText: '#ffffff',
      },
      error: {
        main: '#C2300A',
        light: '#FDEDE8',
        dark: '#9E2708',
        contrastText: '#ffffff',
        strong: '#C63E1E', // Isian tegas: hanya chip Darurat & lencana jumlah darurat.
      },
      warning: {
        main: '#FFAE1F',
        light: '#FEF5E5',
        dark: '#E89A0C',
        contrastText: '#111827',
        // Tepi dan ikon kuning yang harus terbaca (rancangan kalender agenda, token status/peringatan-garis).
        // 5,43:1 di atas putih dan 5,01:1 di atas warning.light; amber utama hanya 1,71:1.
        garis: '#9A5B00',
      },
      grey: {
        100: '#F2F6FA',
        200: '#EAEFF4',
        300: '#DFE5EF',
        400: '#7C8FAC',
        500: '#5A6A85',
        600: '#2A3547',
      },
      // text: {
      //   primary: '##7C858A', // Warna teks utama menjadi hitam di light mode
      //   // secondary: '',
      //   secondary: '#000000',
      // },
      text: {
        primary: '#2A3547',
        secondary: '#2A3547',
      },
      action: {
        disabledBackground: 'rgba(73,82,88,0.12)',
        hoverOpacity: 0.02,
        hover: '#f6f9fc',
      },
      divider: '#e5eaef',
      background: {
        paper: '#ffffff', // Latar belakang utama halaman tetap putih (sidebar/header)
        default: '#f0f0f0',   // Area di bawah `topcards` abu-abu terang
      },
    },
  };
  
  const baseDarkTheme = {
    direction: 'ltr',
    palette: {
      primary: {
        main: '#5D87FF',
        light: '#ECF2FF',
        dark: '#4570EA',
      },
      secondary: {
        main: '#777e89',
        light: '#1C455D',
        dark: '#173f98',
      },
      success: {
        main: '#13DEB9',
        light: '#1B3C48',
        dark: '#02b3a9',
        contrastText: '#111827',
      },
      info: {
        main: '#539BFF',
        light: '#223662',
        dark: '#3D8BEF',
        contrastText: '#111827',
      },
      error: {
        main: '#FA896B',
        light: '#4B313D',
        dark: '#f3704d',
        contrastText: '#111827',
        strong: '#FF8F78', // Isian tegas (gelap), teks di atasnya #1B1F3B.
      },
      warning: {
        main: '#FFAE1F',
        light: '#4D3A2A',
        dark: '#E89A0C',
        contrastText: '#111827',
        // Padanan mode gelap token garis: kuning muda yang terbaca di atas latar gelap dan warning.light.
        garis: '#FFC857',
      },
      grey: {
        100: '#333F55',
        200: '#465670',
        300: '#7C8FAC',
        400: '#DFE5EF',
        500: '#EAEFF4',
        600: '#F2F6FA',
        A700: '#465670',
      },
      text: {
        primary: '#ffffff', // Teks utama putih di dark mode
        secondary: '#b0b3b8', // Teks sekunder abu-abu muda
      },
      action: {
        disabledBackground: 'rgba(73,82,88,0.12)',
        hoverOpacity: 0.02,
        hover: '#333F55',
      },
      divider: '#333F55',
      background: {
        default: '#171c23', // Latar belakang utama halaman di dark mode
        paper: '#1e1e2d',   // Area di bawah `topcards` gelap
      },
    },
  };
  
  export { baseDarkTheme, baselightTheme };
  