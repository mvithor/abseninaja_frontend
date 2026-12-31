import { useRef } from 'react';
import PropTypes from 'prop-types';
import { Box, List } from '@mui/material';
import NavItem from './NavItem';
import NavCollapse from './NavCollapse';
import NavGroup from './NavGroup/NavGroup';
import { usePertahankanFokusMenu } from './fokusMenu';

// Id seluruh item (termasuk anak) sebagai teks: berubah hanya bila susunan menu berubah, bukan tiap render.
const tandaMenu = (menu) => (Array.isArray(menu)
  ? menu.map((item) => `${item?.id ?? item?.subheader ?? ''}[${tandaMenu(item?.children)}]`).join('|')
  : '');

/**
 * Daftar menu sidebar. Memisahkan penyusunan menu (SidebarItems) dari penggambarannya, dan memulihkan fokus papan ketik
 * bila item yang berfokus hilang saat menu disusun ulang (fokusMenu.js).
 */
const DaftarMenuSidebar = ({ menuItems, pathDirect, pathWithoutLastPart, hideMenu, onKlikItem }) => {
  const akar = useRef(null);
  usePertahankanFokusMenu(akar, tandaMenu(menuItems));

  return (
    <Box sx={{ px: 3 }} ref={akar}>
      <List sx={{ pt: 0 }} className="sidebarNav">
        {menuItems.map((item) => {
          if (item.subheader) {
            return <NavGroup item={item} hideMenu={hideMenu} key={item.subheader} />;
          } else if (item.children) {
            return (
              <NavCollapse
                menu={item}
                pathDirect={pathDirect}
                hideMenu={hideMenu}
                pathWithoutLastPart={pathWithoutLastPart}
                level={1}
                key={item.id}
                onClick={onKlikItem}
              />
            );
          }
          return (
            <NavItem
              item={item}
              key={item.id}
              pathDirect={pathDirect}
              hideMenu={hideMenu}
              onClick={onKlikItem}
            />
          );
        })}
      </List>
    </Box>
  );
};

DaftarMenuSidebar.propTypes = {
  menuItems: PropTypes.array.isRequired,
  pathDirect: PropTypes.any,
  pathWithoutLastPart: PropTypes.any,
  hideMenu: PropTypes.any,
  onKlikItem: PropTypes.func,
};

export default DaftarMenuSidebar;
