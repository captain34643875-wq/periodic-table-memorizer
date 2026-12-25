type PhoneProps = {
  src: string
  alt: string
  className?: string
  /** Above-the-fold images skip lazy loading. */
  priority?: boolean
  sizes?: string
}

/** Real app screenshot inside a minimal phone frame. */
export function Phone({ src, alt, className = "", priority = false, sizes }: PhoneProps) {
  return (
    <figure className={`phone${className ? ` ${className}` : ""}`}>
      <div className="phone__frame">
        <div className="phone__screen">
          <img
            src={src}
            alt={alt}
            width={720}
            height={1125}
            loading={priority ? "eager" : "lazy"}
            decoding="async"
            sizes={sizes}
          />
        </div>
      </div>
    </figure>
  )
}
