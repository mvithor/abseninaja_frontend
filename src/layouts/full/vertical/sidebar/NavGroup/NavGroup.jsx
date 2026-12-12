import PropTypes from 'prop-types';
import { ListSubheader, styled } from '@mui/material';
import { IconDots } from '@tabler/icons-react';

// Di luar render: tipe komponen yang dibuat ulang tiap render memasang ulang subjudul pada setiap render.
const ListSubheaderStyle = styled(ListSubheader, {
  shouldForwardProp: (prop) => prop !== 'sempit',
})(({ theme, sempit }) => ({
  ...theme.typography.overline,
  fontWeight: '700',
  marginTop: theme.spacing(3),
  marginBottom: theme.spacing(0),
  color: theme.palette.text.secondary,
  lineHeight: '26px',
  padding: '3px 12px',
  marginLeft: sempit ? '' : '-10px',
}));

const NavGroup = ({ item, hideMenu }) => (
  <ListSubheaderStyle disableSticky sempit={Boolean(hideMenu)}>
    {hideMenu ? <IconDots size="14" aria-hidden="true" /> : item.subheader}
  </ListSubheaderStyle>
);

NavGroup.propTypes = {
  item: PropTypes.object,
  hideMenu: PropTypes.any,
};

export default NavGroup;
