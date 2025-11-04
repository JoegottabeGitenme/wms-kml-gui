import { useState } from 'react';
import KMZVerifyModal from './KMZVerifyModal';

function VerifyKMZButton() {
  const [showModal, setShowModal] = useState(false);

  return (
    <>
      <button onClick={() => setShowModal(true)} className="verify-kmz-btn">
        🔍 Verify KMZ
      </button>
      {showModal && <KMZVerifyModal onClose={() => setShowModal(false)} />}
    </>
  );
}

export default VerifyKMZButton;
