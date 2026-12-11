import React from 'react';
import PropTypes from 'prop-types';
import { Card, CardHeader, CardContent, Divider } from '@mui/material';
import { useGlass } from 'src/components/glass/glassContext';
import { permukaanKacaRingan } from 'src/components/glass/glassGaya';

const ChildCard = ({ title, children }) => {
  // Kartu bersarang: kaca ringan tanpa blur (blur sudah ada di kartu induknya).
  const glass = useGlass();
  return (
    <Card
      sx={(theme) => ({
        padding: 0,
        ...(glass && { borderRadius: '16px', ...permukaanKacaRingan(theme) }),
      })}
      variant="outlined"
    >
      {title ? (
        <>
          <CardHeader title={title} />
          <Divider />{' '}
        </>
      ) : (
        ''
      )}

      <CardContent>{children}</CardContent>
    </Card>
  );
};

ChildCard.propTypes = {
  title: PropTypes.string,
  children: PropTypes.node,
  footer: PropTypes.node,
};

export default ChildCard;
