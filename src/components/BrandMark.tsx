const mark = `${import.meta.env.BASE_URL}assets/brand/intos-mark.png`;

export function BrandMark() {
  return <img className="intos-brand-mark" src={mark} alt="" draggable={false} />;
}
