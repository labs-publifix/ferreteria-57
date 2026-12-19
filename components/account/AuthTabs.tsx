"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, PasswordInput } from "@/components/ui";
import { createClient } from "@/lib/supabase/client";
import { translateAuthError } from "@/lib/supabase/authErrors";
import { ForgotPasswordForm } from "./ForgotPasswordForm";
import { avisarRegistroConEmpresa, validarCodigoEmpresa } from "@/app/(site)/cuenta/empresarialActions";
import { textoAutorizacion } from "@/lib/club57/empresas/empleados";

type Tab = "login" | "signup";
type LoginView = "credentials" | "forgot";

// Un solo <input> reutilizado por los 3 campos de los 2 formularios: mismo
// estilo que ya usa ContactSection.tsx en checkout, para no inventar un
// segundo lenguaje visual de formularios en el sitio.
function FormField({
  id,
  label,
  type,
  value,
  onChange,
  autoComplete,
  minLength,
  required = true,
  placeholder,
}: {
  id: string;
  label: string;
  type: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
  minLength?: number;
  required?: boolean;
  placeholder?: string;
}) {
  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1.5 block font-sans text-sm font-medium text-brand-black"
      >
        {label}
      </label>
      <input
        id={id}
        type={type}
        required={required}
        minLength={minLength}
        autoComplete={autoComplete}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-md border border-brand-slate/30 px-4 py-2.5 font-sans text-sm text-brand-black placeholder:text-brand-slate/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-slate"
      />
    </div>
  );
}

// Formulario con dos pestañas (patrón WAI-ARIA "Tabs") para no competir por
// espacio en 375px: solo un formulario visible a la vez, en vez de mostrar
// login y registro apilados. Cada pestaña tiene su propio estado y su
// propio submit — comparten estilos (FormField) pero no lógica, para que un
// error en uno no deje campos a medias en el otro.
//
// `next` (ya validado en el servidor con safeNextPath, ver /cuenta): a
// dónde regresar después de entrar o registrarse — p. ej. el artículo del
// blog desde el que se pidió la guía. Sin `next`, todo sigue igual:
// refresh() y el visitante se queda en /cuenta.
export function AuthTabs({
  next = null,
  initialTab = "login",
  origen,
}: {
  next?: string | null;
  initialTab?: Tab;
  /** «sucursal»: la persona llegó por el QR de la caja (se guarda como origen del alta). */
  origen?: "sucursal";
} = {}) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const tabListId = useId();

  return (
    <div className="flex w-full max-w-sm flex-col gap-5">
      <div
        role="tablist"
        aria-label="Iniciar sesión o crear cuenta"
        id={tabListId}
        className="flex rounded-lg border border-brand-slate/30 p-1"
      >
        <TabButton active={tab === "login"} onClick={() => setTab("login")}>
          Iniciar sesión
        </TabButton>
        <TabButton active={tab === "signup"} onClick={() => setTab("signup")}>
          Crear cuenta
        </TabButton>
      </div>

      {tab === "login" ? <LoginPanel next={next} /> : <SignupForm next={next} origen={origen} />}
    </div>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`min-h-9 flex-1 rounded-md font-sans text-sm font-semibold transition-colors ${
        active
          ? "bg-brand-slate text-white"
          : "text-brand-slate hover:bg-brand-gray"
      }`}
    >
      {children}
    </button>
  );
}

// La pestaña "Iniciar sesión" alterna entre el formulario de credenciales
// y el de recuperación en el mismo espacio, en vez de mandar a otra
// pantalla — evita perder el contexto de "sigo intentando entrar" con una
// navegación completa por algo que es un caso secundario del mismo flujo.
function LoginPanel({ next }: { next: string | null }) {
  const [view, setView] = useState<LoginView>("credentials");
  return view === "credentials" ? (
    <LoginForm next={next} onForgotPassword={() => setView("forgot")} />
  ) : (
    <ForgotPasswordForm onBack={() => setView("credentials")} />
  );
}

// Navegación completa (no router.push) para que la página de destino se
// pinte ya con la sesión en las cookies y el navegador respete el #ancla.
function goToNext(next: string) {
  window.location.assign(next);
}

function LoginForm({ next, onForgotPassword }: { next: string | null; onForgotPassword: () => void }) {
  const router = useRouter();
  const emailId = useId();
  const passwordId = useId();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setError(null);

    const supabase = createClient();
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (signInError) {
      setError(translateAuthError(signInError.message));
      setIsSubmitting(false);
      return;
    }

    // La sesión ya quedó en las cookies (createBrowserClient las escribe
    // ahí, no en localStorage, justo para esto): refresh() vuelve a pedir
    // los Server Components de la ruta actual, que ahora sí ven sesión.
    if (next) {
      goToNext(next);
      return;
    }
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
      {error && (
        <p
          role="alert"
          className="rounded-md bg-red-50 px-4 py-2.5 font-sans text-sm text-red-700"
        >
          {error}
        </p>
      )}
      <FormField
        id={emailId}
        label="Correo electrónico"
        type="email"
        autoComplete="email"
        value={email}
        onChange={setEmail}
      />
      <PasswordInput
        id={passwordId}
        label="Contraseña"
        autoComplete="current-password"
        value={password}
        onChange={setPassword}
      />
      <button
        type="button"
        onClick={onForgotPassword}
        className="self-end font-sans text-xs font-medium text-brand-slate underline underline-offset-2 hover:text-brand-black"
      >
        ¿Olvidaste tu contraseña?
      </button>
      <Button type="submit" disabled={isSubmitting} className="w-full">
        {isSubmitting ? "Iniciando sesión…" : "Iniciar sesión"}
      </Button>
    </form>
  );
}

function SignupForm({ next, origen }: { next: string | null; origen?: "sucursal" }) {
  const router = useRouter();
  const nameId = useId();
  const emailId = useId();
  const passwordId = useId();
  const referralCodeId = useId();
  const empresaCodigoId = useId();
  const empresaNumeroId = useId();
  const [fullName, setFullName] = useState("");
  // Club 57 Empresarial: «Tengo código de empresa» (opcional).
  const [conEmpresa, setConEmpresa] = useState(false);
  const [empresaCodigo, setEmpresaCodigo] = useState("");
  const [empresaNumero, setEmpresaNumero] = useState("");
  const [empresaAcepta, setEmpresaAcepta] = useState(false);
  const [empresaInfo, setEmpresaInfo] = useState<{ nombre: string; exigeNumero: boolean } | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [referralCode, setReferralCode] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setError(null);

    const supabase = createClient();

    // El código es opcional, pero si se escribió algo, tiene que ser
    // válido — nunca se descarta en silencio. club57_referral_code_exists()
    // es SECURITY DEFINER a propósito: antes de signUp() todavía no hay
    // sesión, así que una consulta normal a club57_members no vería nada
    // (RLS solo deja leer la fila propia).
    const trimmedReferralCode = referralCode.trim();
    if (trimmedReferralCode) {
      const { data: codeExists, error: codeCheckError } = await supabase.rpc("club57_referral_code_exists", {
        p_code: trimmedReferralCode,
      });
      if (codeCheckError || !codeExists) {
        setError("No encontramos ese código, revísalo e intenta de nuevo.");
        setIsSubmitting(false);
        return;
      }
    }

    // Código de empresa: se valida antes de crear la cuenta para que el
    // empleado sepa en ese momento si está mal. El vínculo lo crea la base
    // al crear la cuenta (queda en revisión de su empresa).
    let empresa: { nombre: string; exigeNumero: boolean } | null = null;
    if (conEmpresa) {
      const info = await validarCodigoEmpresa(empresaCodigo);
      if (info.error || !info.nombre) {
        setError(info.error ?? "No encontramos ese código de empresa.");
        setIsSubmitting(false);
        return;
      }
      empresa = { nombre: info.nombre, exigeNumero: Boolean(info.exigeNumero) };
      setEmpresaInfo(empresa);
      if (empresa.exigeNumero && !empresaNumero.trim()) {
        setError(`${empresa.nombre} pide tu número de empleado.`);
        setIsSubmitting(false);
        return;
      }
      if (!empresaAcepta) {
        setError("Marca la autorización para vincularte con tu empresa.");
        setIsSubmitting(false);
        return;
      }
    }

    const { data, error: signUpError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
          ...(origen === "sucursal" ? { origen_alta: "sucursal" } : {}),
          ...(trimmedReferralCode ? { referred_by_code: trimmedReferralCode } : {}),
          ...(empresa
            ? {
                empresa_codigo: empresaCodigo.trim().toUpperCase(),
                empresa_numero: empresaNumero.trim(),
                empresa_acepta: "true",
              }
            : {}),
        },
      },
    });

    if (signUpError) {
      setError(translateAuthError(signUpError.message));
      setIsSubmitting(false);
      return;
    }

    // Avisa al responsable de la empresa que hay una solicitud nueva.
    if (empresa) await avisarRegistroConEmpresa(email);

    // Con confirmación de correo activada (default de Supabase), signUp
    // crea el usuario pero no regresa sesión hasta que confirme el enlace
    // — no hay nada que refrescar todavía, solo avisar que revise su
    // correo. Si el proyecto tiene la confirmación desactivada, data.session
    // ya viene, y se procede igual que en el login.
    if (data.session) {
      if (next) {
        goToNext(next);
        return;
      }
      router.refresh();
      return;
    }

    setNeedsConfirmation(true);
    setIsSubmitting(false);
  }

  if (needsConfirmation) {
    return (
      <p
        role="status"
        className="rounded-lg bg-brand-gray px-4 py-3 font-sans text-sm text-brand-black"
      >
        ¡Listo! Te enviamos un correo a <strong>{email}</strong> para
        confirmar tu cuenta — ábrelo para poder iniciar sesión.
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
      {error && (
        <p
          role="alert"
          className="rounded-md bg-red-50 px-4 py-2.5 font-sans text-sm text-red-700"
        >
          {error}
        </p>
      )}
      <FormField
        id={nameId}
        label="Nombre completo"
        type="text"
        autoComplete="name"
        value={fullName}
        onChange={setFullName}
      />
      <FormField
        id={emailId}
        label="Correo electrónico"
        type="email"
        autoComplete="email"
        value={email}
        onChange={setEmail}
      />
      <PasswordInput
        id={passwordId}
        label="Contraseña"
        autoComplete="new-password"
        minLength={6}
        value={password}
        onChange={setPassword}
      />
      <FormField
        id={referralCodeId}
        label="¿Alguien te invitó a Club 57? Ingresa su código (opcional)"
        type="text"
        autoComplete="off"
        required={false}
        placeholder="Código de referido"
        value={referralCode}
        onChange={setReferralCode}
      />
      <div className="rounded-lg border border-brand-slate/20 p-3 text-left">
        <label className="flex min-h-11 items-center gap-2 font-sans text-sm font-medium text-brand-black">
          <input
            type="checkbox"
            checked={conEmpresa}
            onChange={(event) => setConEmpresa(event.target.checked)}
            className="size-5 rounded border-brand-slate/40 accent-brand-orange"
          />
          Tengo código de empresa (Club 57 Empresarial)
        </label>
        {conEmpresa && (
          <div className="mt-2 flex flex-col gap-3">
            <FormField
              id={empresaCodigoId}
              label="Código de tu empresa"
              type="text"
              autoComplete="off"
              placeholder="F57-XXXX-XXXX"
              value={empresaCodigo}
              onChange={(value) => {
                setEmpresaCodigo(value.toUpperCase());
                setEmpresaInfo(null);
              }}
            />
            <FormField
              id={empresaNumeroId}
              label={empresaInfo?.exigeNumero ? "Número de empleado" : "Número de empleado (si tu empresa lo pide)"}
              type="text"
              autoComplete="off"
              required={Boolean(empresaInfo?.exigeNumero)}
              value={empresaNumero}
              onChange={setEmpresaNumero}
            />
            <label className="flex items-start gap-2 font-sans text-xs text-brand-black">
              <input
                type="checkbox"
                checked={empresaAcepta}
                onChange={(event) => setEmpresaAcepta(event.target.checked)}
                className="mt-0.5 size-5 shrink-0 rounded border-brand-slate/40 accent-brand-orange"
              />
              <span>{textoAutorizacion(empresaInfo?.nombre ?? "mi empresa")}</span>
            </label>
            <p className="font-sans text-xs text-brand-slate/70">
              Tu empresa revisará tu solicitud antes de que puedas comprar con cargo a ella.
            </p>
          </div>
        )}
      </div>
      <Button type="submit" disabled={isSubmitting} className="w-full">
        {isSubmitting ? "Creando cuenta…" : "Crear cuenta"}
      </Button>
    </form>
  );
}
