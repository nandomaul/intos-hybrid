// A watch belongs to the visible map. Ignore a late callback after it closes.
export function followDeviceLocation(
  geolocation: Geolocation,
  onPosition: (lat: number, lon: number) => void,
  onUnavailable: (denied: boolean) => void,
) {
  let active = true;
  let watch: number | undefined;
  try {
    watch = geolocation.watchPosition(({ coords }) => {
      if (active && Number.isFinite(coords.latitude) && Number.isFinite(coords.longitude)) {
        onPosition(coords.latitude, coords.longitude);
      }
    }, error => {
      if (active) onUnavailable(error.code === 1);
    }, { maximumAge: 60000, timeout: 12000 });
  } catch { onUnavailable(false); }
  return () => {
    active = false;
    if (watch !== undefined) geolocation.clearWatch(watch);
  };
}
