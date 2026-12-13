import LoginForm from "./login-form";

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <section className="w-full max-w-md rounded-2xl border border-border bg-card p-8 shadow-sm">
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Administración
          </h1>

          <p className="mt-2 text-sm text-muted-foreground">
            Ingresa para administrar tu tienda.
          </p>
        </div>

        <LoginForm />

        <p className="mt-8 text-center text-xs text-muted-foreground">
          Acceso exclusivo para el administrador de la tienda.
        </p>
      </section>
    </main>
  );
}