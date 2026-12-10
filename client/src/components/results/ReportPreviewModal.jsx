import React from 'react';
import PdfPreviewPopup from '../common/PdfPreviewPopup.jsx';

export default function ReportPreviewModal(props) {
  return <PdfPreviewPopup {...props} kind="report" addHeader={true} />;
}
