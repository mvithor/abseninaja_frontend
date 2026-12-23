import test from 'node:test';
import assert from 'node:assert/strict';
import { ukurSidebar } from './lebarSidebar.js';

const dokumen = (kotak) => ({
  querySelector: (pemilih) => {
    assert.equal(pemilih, '.MuiDrawer-docked .MuiDrawer-paper');
    return kotak && { getBoundingClientRect: () => kotak };
  },
});

test('bilah demo digeser selebar sidebar tetap yang menempel di kiri, selain itu tidak', () => {
  assert.equal(ukurSidebar(dokumen({ left: 0, right: 270, width: 270, height: 900 })), 270);
  assert.equal(ukurSidebar(dokumen({ left: 0, right: 87.4, width: 87.4, height: 900 })), 87);
  // Ponsel dan tablet: tidak ada sidebar tetap, atau sidebar disembunyikan atau digeser keluar layar.
  assert.equal(ukurSidebar(dokumen(null)), 0);
  assert.equal(ukurSidebar(dokumen({ left: -270, right: 0, width: 270, height: 900 })), 0);
  assert.equal(ukurSidebar(dokumen({ left: 0, right: 0, width: 0, height: 0 })), 0);
  // Sidebar di kanan tidak menggeser bilah ke kanan.
  assert.equal(ukurSidebar(dokumen({ left: 1170, right: 1440, width: 270, height: 900 })), 0);
});
