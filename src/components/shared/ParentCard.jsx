import PropTypes from 'prop-types';
import { Card, CardHeader, CardContent, Divider, Box } from '@mui/material';
import { useSelector } from 'react-redux';
import { pilihTampilan } from '../../store/customizer/tampilanPeran.js';
import { useGlass } from 'src/components/glass/glassContext';
import {
  masukBertahap,
  permukaanGlass,
  RADIUS_KACA,
} from 'src/components/glass/glassGaya';

const ParentCard = ({ title, children, footer }) => {
  const customizer = useSelector(pilihTampilan);
  // Di dalam PanggungGlass kartu ini menjadi permukaan kaca tingkat atas (satu-satunya yang ber-blur di halaman).
  const glass = useGlass();
  return (
    <Card
      sx={(theme) => ({
        padding: 0,
        ...(glass && {
          borderRadius: RADIUS_KACA,
          ...permukaanGlass(theme),
          ...masukBertahap(0),
        }),
      })}
      elevation={customizer.isCardShadow ? 9 : 0}
      variant={!customizer.isCardShadow ? 'outlined' : undefined}
    >
      <CardHeader title={title} />
      <Divider />

      <CardContent>{children}</CardContent>
      {footer ? (
        <>
          <Divider />
          <Box p={3}>{footer}</Box>
        </>
      ) : (
        ''
      )}
    </Card>
  );
};

ParentCard.propTypes = {
  title: PropTypes.string.isRequired,
  children: PropTypes.node,
  footer: PropTypes.node,
};

export default ParentCard;
