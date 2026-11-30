import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { deliveryApi } from '../api/services';

const LocationContext = createContext(null);
const STORAGE_KEY = 'nt_location';

/** Holds the customer's delivery PIN code and its serviceability (shown in the header like quick-commerce apps). */
export function LocationProvider({ children }) {
  const [location, setLocation] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY)) || null;
    } catch {
      return null;
    }
  });
  const [pickerOpen, setPickerOpen] = useState(false);

  // Re-check on load so cutoff-based messages ("same-day available") stay current.
  useEffect(() => {
    if (location?.pincode) {
      deliveryApi
        .check(location.pincode)
        .then((info) => setLocation(info))
        .catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (location) localStorage.setItem(STORAGE_KEY, JSON.stringify(location));
  }, [location]);

  const checkPincode = useCallback(async (pincode) => {
    const info = await deliveryApi.check(pincode);
    if (info.serviceable) setLocation(info);
    return info;
  }, []);

  const value = useMemo(
    () => ({
      location,
      pincode: location?.serviceable ? location.pincode : null,
      checkPincode,
      setLocation,
      pickerOpen,
      openPicker: () => setPickerOpen(true),
      closePicker: () => setPickerOpen(false),
    }),
    [location, checkPincode, pickerOpen],
  );

  return <LocationContext.Provider value={value}>{children}</LocationContext.Provider>;
}

export const useLocationCtx = () => useContext(LocationContext);
