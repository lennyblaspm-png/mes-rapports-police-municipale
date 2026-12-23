"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Cross, QuestionBox, Sheet } from "@/components/sheet";
import { dateToParisInput } from "@/lib/dates";
import { clearDraft, draftKeyOf, readDraft, writeDraft, type VideoMeta } from "@/lib/draft";
import { INTERVENTION_LIEUX, INTERVENTION_MOTIFS, KINDS, QUALIFICATIONS, WEAPONS, type QuestionId } from "@/lib/reports/kinds";
import type { Kind } from "@/lib/reports/types";
import {
  isAnswered,
  parseReport,
  questionOf,
  type FieldErrors,
  type FieldKey,
  type FormValues,
} from "@/lib/reports/validate";
import { UploadError } from "@/lib/upload-client";
import { Choice, CountField, DateField, LawReminder, LongTextField, YesNoField } from "./controls";
import { IdentityField } from "./identity-field";
import { ItemsField } from "./items-field";
import { SignatureField } from "./signature-field";
import { useVideoUpload } from "./use-video-upload";
import { VideoField } from "./video-field";

const VIDEO_FAILED = "La vidéo n’est pas partie. Réessayez, ou continuez sans vidéo.";
const LONG_ANSWERS: QuestionId[] = ["circonstances", "intervention", "resume", "explicatif"];

type Props = {
  kind: Kind;
  userId: string;
  initial: FormValues;
  identityKnown: boolean;
  isReviewer: boolean;
  maxVideoBytes: number;
  /** Présent quand l'agent corrige un rapport déjà déposé. */
  edit?: { id: string; reference: string; note: string | null; video: VideoMeta | null };
};

export function ReportForm({ kind, userId, initial, identityKnown, isReviewer, maxVideoBytes, edit }: Props) {
  const def = KINDS[kind];
  const router = useRouter();
  const draftKey = edit ? null : draftKeyOf(userId, kind);

  const [values, setValues] = useState(initial);
  const [tried, setTried] = useState(false);
  const [refused, setRefused] = useState<FieldErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [sending, setSending] = useState<"video" | "rapport" | null>(null);
  const [resumed, setResumed] = useState(false);

  const upload = useVideoUpload(edit?.video ?? null, maxVideoBytes);
  const { restore: restoreVideo, clear: clearVideo } = upload;
  const video = upload.state.phase === "pret" ? upload.state.video : null;

  const touched = useRef(false);
  const autoZero = useRef(false);
  const requestId = useRef<string | null>(null);

  const update = useCallback((patch: Partial<FormValues>) => {
    touched.current = true;
    setValues((current) => ({ ...current, ...patch }));
    setRefused({});
    setFailure(null);
  }, []);

  useEffect(() => {
    if (!draftKey) return;
    const frame = requestAnimationFrame(() => {
      const draft = readDraft(draftKey);
      if (!draft) return;
      setValues((current) => ({ ...current, ...draft.values, confirme: false }));
      if (draft.video) void restoreVideo(draft.video);
      setResumed(true);
    });
    return () => cancelAnimationFrame(frame);
  }, [draftKey, restoreVideo]);

  useEffect(() => {
    if (draftKey && (touched.current || video)) writeDraft(draftKey, { values, video });
  }, [draftKey, values, video]);

  const uploading = upload.state.phase === "envoi";
  useEffect(() => {
    if (!uploading) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [uploading]);

  const check = tried ? parseReport(kind, values) : null;
  const errors: FieldErrors = { ...(check && !check.ok ? check.errors : {}), ...refused };
  const wrong = new Set((Object.keys(errors) as FieldKey[]).map(questionOf));

  function startOver() {
    if (draftKey) clearDraft(draftKey);
    touched.current = false;
    setValues({ ...initial, date: dateToParisInput(new Date()) });
    clearVideo();
    setResumed(false);
    setTried(false);
  }

  function showFirstProblem(problems: FieldErrors) {
    const ids = new Set((Object.keys(problems) as FieldKey[]).map(questionOf));
    const first = def.questions.find((question) => ids.has(question.id));
    if (!first) return;
    requestAnimationFrame(() => {
      const block = document.getElementById(`q-${first.id}`);
      block?.scrollIntoView();
      (
        block?.querySelector<HTMLElement>('[aria-invalid="true"]') ??
        block?.querySelector<HTMLElement>("input, textarea, select, button")
      )?.focus({ preventScroll: true });
    });
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (sending) return;
    setTried(true);
    setFailure(null);

    const ready = parseReport(kind, values);
    const problems: FieldErrors = ready.ok ? {} : { ...ready.errors };
    if (upload.state.phase === "erreur") {
      problems.video = VIDEO_FAILED;
      setRefused({ video: problems.video });
    }
    if (Object.keys(problems).length > 0) {
      showFirstProblem(problems);
      return;
    }

    try {
      setSending(uploading ? "video" : "rapport");
      const videoId = video?.id ?? (await upload.settled());
      setSending("rapport");

      requestId.current ??= crypto.randomUUID?.() ?? null;
      const response = await fetch(edit ? `/api/reports/${edit.id}` : "/api/reports", {
        method: edit ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, id: requestId.current, values: { ...values, videoId } }),
      });
      const body = (await response.json().catch(() => null)) as {
        id?: string;
        error?: string;
        fields?: FieldErrors;
      } | null;

      if (response.ok && body?.id) {
        if (draftKey) clearDraft(draftKey);
        touched.current = false;
        // Le bouton reste occupé jusqu'à l'affichage du rapport.
        router.push(isReviewer ? `/rapports/${body.id}?depose=1` : "/deposer");
        router.refresh();
        return;
      }
      setFailure(body?.error ?? "Le serveur n’a pas pu enregistrer le rapport. Réessayez.");
      if (body?.fields) {
        setRefused(body.fields);
        showFirstProblem(body.fields);
      }
    } catch (error) {
      if (error instanceof UploadError) {
        setRefused({ video: VIDEO_FAILED });
        showFirstProblem({ video: VIDEO_FAILED });
      } else if (!(error instanceof DOMException && error.name === "AbortError")) {
        setFailure(
          "Le rapport n’est pas parti : connexion perdue. Vos réponses sont toujours là, réessayez.",
        );
      }
    }
    setSending(null);
  }

  function pickWeapon(weapon: string, checked: boolean) {
    const armes = checked
      ? [...values.armes, weapon]
      : values.armes.filter((value) => value !== weapon);
    const patch: Partial<FormValues> = { armes };
    // Taser seul : aucune balle. On l'inscrit, et on l'efface si une arme à feu s'ajoute.
    const taserOnly = armes.length === 1 && armes[0] === "t7";
    if (taserOnly && values.balles === "") {
      patch.balles = "0";
      autoZero.current = true;
    } else if (!taserOnly && autoZero.current) {
      patch.balles = "";
      autoZero.current = false;
    }
    update(patch);
  }

  const controls: Record<QuestionId, () => ReactNode> = {
    identite: () => (
      <IdentityField values={values} errors={errors} known={identityKnown} update={update} />
    ),
    armes: () => (
      <div className="grid gap-3 sm:grid-cols-3">
        {WEAPONS.map((weapon) => (
          <Choice
            key={weapon.value}
            type="checkbox"
            name="armes"
            checked={values.armes.includes(weapon.value)}
            invalid={Boolean(errors.armes)}
            onChange={(checked) => pickWeapon(weapon.value, checked)}
          >
            {weapon.label}
          </Choice>
        ))}
      </div>
    ),
    balles: () => (
      <CountField
        value={values.balles}
        invalid={Boolean(errors.balles)}
        onChange={(balles) => {
          autoZero.current = false;
          update({ balles });
        }}
      />
    ),
    ldCsi: () => (
      <YesNoField
        name="ldCsi"
        value={values.ldCsi}
        invalid={Boolean(errors.ldCsi)}
        onChange={(ldCsi) => update({ ldCsi })}
      />
    ),
    ldCp: () => (
      <YesNoField
        name="ldCp"
        value={values.ldCp}
        invalid={Boolean(errors.ldCp)}
        onChange={(ldCp) => update({ ldCp })}
      />
    ),
    video: () => (
      <VideoField
        state={upload.state}
        onPick={(file) => {
          setRefused({});
          upload.start(file);
        }}
        onClear={() => {
          setRefused({});
          upload.clear();
        }}
        maxBytes={maxVideoBytes}
        link={values.videoLien}
        linkInvalid={Boolean(errors.video) && upload.state.phase !== "erreur"}
        onLink={(videoLien) => update({ videoLien })}
      />
    ),
    circonstances: () => (
      <LongTextField
        id="circonstances"
        value={values.circonstances}
        invalid={Boolean(errors.circonstances)}
        placeholder="Lieu, menace, sommations, tirs, suites…"
        onChange={(circonstances) => update({ circonstances })}
      />
    ),
    intervention: () => (
      <LongTextField
        id="intervention"
        value={values.intervention}
        invalid={Boolean(errors.intervention)}
        placeholder="Lieu, motif, personnes présentes, déroulé, suites…"
        onChange={(intervention) => update({ intervention })}
      />
    ),
    motif: () => <div className="grid gap-3 sm:grid-cols-2">{INTERVENTION_MOTIFS.map((motif) => <Choice key={motif} type="radio" name="motif" checked={values.motif === motif} invalid={Boolean(errors.motif)} onChange={() => update({ motif })}>{motif}</Choice>)}</div>,
    resume: () => <LongTextField id="resume" value={values.resume} invalid={Boolean(errors.resume)} placeholder="Résumé bref des faits et de l’intervention…" onChange={(resume) => update({ resume })} />,
    lieu: () => <div className="grid gap-3 sm:grid-cols-2">{INTERVENTION_LIEUX.map((lieu) => <Choice key={lieu} type="checkbox" name="lieu" checked={values.lieu.includes(lieu)} invalid={Boolean(errors.lieu)} onChange={(checked) => update({ lieu: checked ? [...values.lieu, lieu] : values.lieu.filter((value) => value !== lieu) })}>{lieu}</Choice>)}</div>,
    renfort: () => (
      <YesNoField
        name="renfort"
        value={values.renfort}
        invalid={Boolean(errors.renfort)}
        onChange={(renfort) => update({ renfort })}
      />
    ),
    qualification: () => (
      <div className="grid gap-3 sm:grid-cols-3">
        {QUALIFICATIONS.map((option) => (
          <Choice
            key={option.value}
            type="radio"
            name="qualification"
            checked={values.qualification === option.value}
            invalid={Boolean(errors.qualification)}
            onChange={() => update({ qualification: option.value })}
          >
            {option.label}
            <span className="block text-base font-normal">{option.full}</span>
          </Choice>
        ))}
      </div>
    ),
    explicatif: () => (
      <LongTextField
        id="explicatif"
        value={values.explicatif}
        invalid={Boolean(errors.explicatif)}
        placeholder="Lieu, motif de la saisie, déroulé, remise des objets…"
        onChange={(explicatif) => update({ explicatif })}
      />
    ),
    objets: () => (
      <ItemsField
        items={values.objets}
        invalid={Boolean(errors.objets)}
        onChange={(objets) => update({ objets })}
      />
    ),
    date: () => (
      <DateField
        value={values.date}
        invalid={Boolean(errors.date)}
        onChange={(date) => update({ date })}
      />
    ),
    signature: () => (
      <SignatureField
        value={values.signature}
        name={values.nom}
        invalid={Boolean(errors.signature)}
        onChange={(signature) => update({ signature })}
      />
    ),
  };

  const stub = (
    <nav aria-label="Avancement du rapport">
      <div className="formulaire-masthead">
        <img src="/logos/police-municipale.png" alt="Police municipale" />
        <strong>POLICE MUNICIPALE</strong>
        <span>Direction de la police municipale</span>
      </div>
      <p className="titre mb-6 hidden text-[6.5rem] leading-[0.75]! min-[60rem]:block" aria-hidden>
        {def.code}
      </p>
      <ol className="suivi">
        {def.questions.map((question, index) => {
          const done = isAnswered(question.id, values, video !== null);
          return (
            <li key={question.id} data-manque={wrong.has(question.id)}>
              <a href={`#q-${question.id}`}>
                <Cross on={done} small>
                  {index + 1}
                </Cross>
                <span className="suivi-nom max-[59.99rem]:sr-only">
                  {question.short}
                  <span className="sr-only">{done ? ", rempli" : ", à remplir"}</span>
                </span>
              </a>
            </li>
          );
        })}
      </ol>
      {draftKey && (
        <p className="mt-7 hidden text-base leading-snug min-[60rem]:block">
          Brouillon gardé sur cet appareil jusqu’au dépôt.
        </p>
      )}
    </nav>
  );

  return (
    <form onSubmit={submit} noValidate>
      <Sheet kind={kind} stub={stub} progress>
        <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 pb-5">
          <h1 className="titre text-[clamp(3.25rem,9vw,5rem)]">{def.title}</h1>
          <p className="numero text-2xl">N° {edit ? edit.reference : "attribué au dépôt"}</p>
        </header>

        {edit?.note && (
          <p className="mb-5 border-2 border-rouge bg-white px-4 py-3">
            <strong className="text-rouge">À corriger&nbsp;:</strong> {edit.note}
          </p>
        )}
        {resumed && (
          <p className="mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-1 bg-white px-4 py-2.5">
            Brouillon repris là où vous l’aviez laissé.
            <button type="button" className="lien" onClick={startOver}>
              Repartir de zéro
            </button>
          </p>
        )}

        <div className="cadre">
          {def.questions.map((question, index) => (
            <QuestionBox
              key={question.id}
              number={index + 1}
              question={question}
              long={LONG_ANSWERS.includes(question.id)}
              error={question.id === "identite" ? undefined : errors[question.id]}
              extra={
                question.id === "ldCsi" || question.id === "ldCp" ? (
                  <LawReminder id={question.id} />
                ) : null
              }
            >
              {controls[question.id]()}
            </QuestionBox>
          ))}
        </div>

        <footer className="flex flex-col gap-4 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <div role="status" className="space-y-2">
            {failure && <p className="erreur mt-0!">{failure}</p>}
            {wrong.size > 0 && (
              <p className="font-semibold">
                À compléter&nbsp;:{" "}
                {def.questions.map(
                  (question, index) =>
                    wrong.has(question.id) && (
                      <span key={question.id}>
                        <a href={`#q-${question.id}`} className="lien">{`n°\u00a0${index + 1}`}</a>{" "}
                      </span>
                    ),
                )}
              </p>
            )}
          </div>
          <button
            type="submit"
            disabled={sending !== null}
            className="btn btn-encre min-h-14 px-8 text-xl"
          >
            {sending === "video"
              ? "Fin d’envoi de la vidéo…"
              : sending === "rapport"
                ? "Dépôt en cours…"
                : edit
                  ? "Renvoyer le rapport corrigé"
                  : "Déposer le rapport"}
          </button>
        </footer>
      </Sheet>
    </form>
  );
}
