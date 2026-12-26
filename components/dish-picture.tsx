// There is one drawing in public/dishes for each dish, so "Masala Dosa (Large)"
// uses masala-dosa.svg.
export function pictureOf(dishName: string) {
  const file = dishName.replace(/ \(.*/, "").toLowerCase().replaceAll(" ", "-");
  return `/dishes/${file}.svg`;
}

export function DishPicture({
  name,
  className = "",
}: {
  name: string;
  className?: string;
}) {
  return (
    // The name is always written next to the picture, so the alt text is empty.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={pictureOf(name)}
      alt=""
      width={100}
      height={100}
      className={className}
    />
  );
}
