export function ShareQrCode() {
  return (
    <section className="rounded-3xl border border-white/10 bg-white/[0.055] p-5 text-center">
      <h2 className="mb-4 text-lg font-black text-white">
        Partager et installer l'application
      </h2>

      <div className="mb-4 space-y-2 text-left">
        <p className="text-sm font-semibold text-white">
          <span className="text-emerald-300">1.</span> Partager l'application
        </p>

        <p className="text-sm font-semibold text-white">
          <span className="text-emerald-300">2.</span> Ajouter à l'écran
          d'accueil
        </p>
      </div>

      <p className="mb-4 text-sm text-muted">
        Scannez ce QR code pour accéder à l'application.
      </p>

      <div className="mx-auto w-fit rounded-2xl bg-white p-3">
        <img
          src={`${import.meta.env.BASE_URL}qr-rendement.png`}
          alt="QR code pour accéder à l'application Rendement"
          className="h-44 w-44 object-contain"
          loading="lazy"
        />
      </div>
    </section>
  )
}
