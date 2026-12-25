import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Button } from '../components/Button';
import { Field, type TypeIn } from '../components/Field';
import { FormPage } from '../components/FormPage';
import { Press } from '../components/Press';
import { BottomSheet } from '../components/Sheet';
import { Txt } from '../components/Txt';
import { cleanEmail, CODE_LENGTH, deleteAccount, enterCode, logOut, looksLikeEmail, sendCode, WAIT, type Problem } from '../data/account';
import { useLibrary } from '../data/library';
import { getSettings, saveSettings } from '../data/settings';
import { clashIn } from '../data/trips';
import { notSaved, upload, uploadStatus } from '../data/uploads';
import { globeView } from '../globe/view';
import type { RootParams } from '../navigation/routes';
import { text } from '../text';
import { colors, TOUCH } from '../theme/theme';

const words = text.account;
const warn = (error: unknown) => console.warn('What is not saved could not be read', error);

function ProblemText({ problem }: { problem?: Problem }) {
  if (!problem) return null;
  return <Txt accessibilityRole="alert" accessibilityLiveRegion="polite" kind="footnote" color="danger" style={styles.problem}>{words.problems[problem]}</Txt>;
}

/** Creates an account or logs in. Both only need an email address, because there is no password. */
export function EmailScreen({ navigation, route }: NativeStackScreenProps<RootParams, 'Email'>) {
  const { isNew } = route.params;
  const [typed, setTyped] = useState('');
  const [problem, setProblem] = useState<Problem>();
  const [sending, setSending] = useState(false);
  const email = cleanEmail(typed);
  const send = async () => {
    if (sending || !email) return;
    if (!looksLikeEmail(email)) return setProblem('email');
    setProblem(undefined);
    setSending(true);
    const answer = await sendCode(email, isNew);
    setSending(false);
    // The user went back while it was sent.
    if (!navigation.isFocused()) return;
    if (answer.problem) setProblem(answer.problem);
    else navigation.navigate('Code', { email, isNew, sentAt: answer.sentAt });
  };
  const change = () => {
    setProblem(undefined);
    navigation.setParams({ isNew: !isNew });
  };
  const { title, body, other, otherButton } = isNew ? words.create : words.logIn;
  return (
    <FormPage
      title={title}
      body={body}
      end={
        <Press accessibilityLabel={`${other} ${otherButton}`} disabled={sending} onPress={change} style={styles.other}>
          <Txt kind="subhead" color="textSecondary">{other}</Txt>
          <Txt kind="subheadStrong">{otherButton}</Txt>
        </Press>
      }>
      <Txt accessible={false} importantForAccessibility="no" kind="footnoteStrong" color="textSecondary" style={styles.label}>{words.email}</Txt>
      <Field
        label={words.email}
        value={typed}
        onChangeText={next => { setTyped(next); setProblem(undefined); }}
        onSubmitEditing={send}
        placeholder={words.example}
        keyboardType="email-address"
        autoComplete="email"
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="go"
        submitBehavior="submit"
        style={[styles.field, problem && styles.wrong]}
      />
      <ProblemText problem={problem} />
      <Button title={sending ? words.sending : words.send} disabled={sending || !email} onPress={send} style={styles.button} />
      {isNew && <Txt kind="footnote" color="textSecondary" style={styles.note}>{words.create.note}</Txt>}
    </FormPage>
  );
}

const inMinutes = (ms: number) => {
  const seconds = Math.ceil(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

/** How long until the user can ask for a new code. */
function useWait(sentAt: number) {
  const [now, setNow] = useState(Date.now);
  // Not longer than a minute, also when the clock of the phone was changed.
  const left = Math.min(WAIT, sentAt + WAIT - now);
  const waiting = left > 0;
  useEffect(() => {
    setNow(Date.now());
    if (!waiting) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [sentAt, waiting]);
  return Math.max(0, left);
}

export function CodeScreen({ navigation, route }: NativeStackScreenProps<RootParams, 'Code'>) {
  const { email, isNew, sentAt } = route.params;
  const [code, setCode] = useState('');
  const [problem, setProblem] = useState<Problem>();
  const [busy, setBusy] = useState<'checking' | 'sending'>();
  const [sentAgain, setSentAgain] = useState(false);
  const left = useWait(sentAt);
  const input = useRef<TypeIn>(null);

  const confirm = async (entered: string) => {
    if (busy) return;
    setBusy('checking');
    const wrong = await enterCode(email, entered);
    setBusy(undefined);
    if (wrong) {
      setProblem(wrong);
      // A code that did not arrive at the server can still be right.
      if (wrong === 'code') setCode('');
      input.current?.focus();
      return;
    }
    // After the first launch, the globe opens by itself. See Navigation.
    if (getSettings().firstLaunchDone) saveSettings({ firstLaunch: [] });
    else navigation.reset({ index: 0, routes: [{ name: 'PhotoAccess' }] });
  };
  const type = (typed: string) => {
    if (busy) return;
    // Someone can paste it with a space in the middle.
    const next = typed.replace(/\D/g, '').slice(0, CODE_LENGTH);
    setCode(next);
    setProblem(undefined);
    if (next.length === CODE_LENGTH && next !== code) confirm(next);
  };
  const again = async () => {
    if (busy) return;
    setBusy('sending');
    setProblem(undefined);
    const answer = await sendCode(email, isNew);
    setBusy(undefined);
    if (answer.problem) return setProblem(answer.problem);
    setCode('');
    setSentAgain(true);
    navigation.setParams({ sentAt: answer.sentAt });
  };

  return (
    <FormPage title={words.code.title} body={words.code.body(email)}>
      <Pressable accessible={false} onPress={() => input.current?.focus()} style={styles.code}>
        {Array.from({ length: CODE_LENGTH }, (_, i) => (
          <View key={i} style={[styles.digit, problem === 'code' ? styles.wrong : i === code.length && styles.next]}>
            <Txt kind="title" maxFontSizeMultiplier={1.4}>{code[i] ?? ''}</Txt>
          </View>
        ))}
        {/* The real field is over the boxes and cannot be seen, so pasting works as everywhere. */}
        <TextInput
          ref={input}
          autoFocus
          accessibilityLabel={words.code.label}
          value={code}
          onChangeText={type}
          keyboardType="number-pad"
          keyboardAppearance="dark"
          autoComplete="one-time-code"
          caretHidden
          disableFullscreenUI
          underlineColorAndroid="transparent"
          style={styles.typed}
        />
      </Pressable>
      <ProblemText problem={problem} />
      {sentAgain && !problem && <Txt accessibilityLiveRegion="polite" kind="footnote" color="textSecondary" style={styles.problem}>{words.code.sent}</Txt>}
      {left > 0 ? (
        <Txt kind="subhead" color="textSecondary" style={styles.wait}>{words.code.wait(inMinutes(left))}</Txt>
      ) : (
        <Press disabled={!!busy} onPress={again} style={styles.again}>
          <Txt kind="subheadStrong">{busy === 'sending' ? words.sending : words.code.again}</Txt>
        </Press>
      )}
      <Button title={busy === 'checking' ? words.code.checking : words.code.confirm} disabled={!!busy || code.length < CODE_LENGTH} onPress={() => confirm(code)} style={styles.confirm} />
    </FormPage>
  );
}

/** What is not in the account yet. It looks again after each step of uploading, because something can arrive while the user reads. Empty until it is known. */
function useNotSaved() {
  const status = uploadStatus.use();
  const [left, setLeft] = useState<Awaited<ReturnType<typeof notSaved>>>();
  // What only needs a moment of internet goes now.
  useEffect(() => { upload().catch(warn); }, []);
  useEffect(() => {
    let current = true;
    const show = (now: typeof left) => { if (current) setLeft(now); };
    notSaved().then(show, error => {
      warn(error);
      // A warning too many is better than one too few.
      show({ waiting: 0, lost: 0, changes: true });
    });
    return () => { current = false; };
  }, [status]);
  return left;
}

/** Asks before logging out, and warns when something would be lost. After that, the log in screen opens by itself. See Navigation. */
export function LogOutSheet({ navigation }: NativeStackScreenProps<RootParams, 'LogOut'>) {
  const say = words.logOut;
  const left = useNotSaved();
  const { areas, trips } = useLibrary();
  // A number would say how many are in hidden areas.
  const quiet = areas.length > 0;
  const { title, body } = left?.waiting ? say.waiting(left.waiting, left.lost, quiet) : left?.changes ? say.changes(!!clashIn(trips)) : say;
  const warns = !!left && (left.waiting > 0 || left.changes);
  const leave = () => {
    globeView.set({ year: null, trip: null });
    logOut();
  };
  return (
    <BottomSheet
      title={title}
      body={body}
      onClose={navigation.goBack}
      footer={
        <View style={styles.buttons}>
          <Button danger kind="quiet" disabled={!left} title={warns ? say.anyway : say.button} onPress={leave} />
          <Button title={say.keep} onPress={navigation.goBack} />
        </View>
      }
    />
  );
}

/** After deleting, the welcome screen opens by itself. See Navigation. */
export function DeleteAccountSheet({ navigation }: NativeStackScreenProps<RootParams, 'DeleteAccount'>) {
  const [problem, setProblem] = useState<Problem>();
  const [busy, setBusy] = useState(false);
  const say = words.delete;
  const lost = useLibrary().dots.some(({ cover, phoneId }) => cover && !phoneId);
  const remove = async () => {
    if (busy) return;
    setProblem(undefined);
    setBusy(true);
    setProblem(await deleteAccount());
    setBusy(false);
  };
  const close = () => { if (!busy) navigation.goBack(); };
  return (
    <BottomSheet
      title={say.title}
      body={say.body(lost)}
      onClose={close}
      footer={
        <View style={styles.buttons}>
          <Button danger kind="quiet" disabled={busy} title={busy ? say.busy : say.button} onPress={remove} />
          <Button disabled={busy} title={say.keep} onPress={close} />
        </View>
      }>
      <ProblemText problem={problem} />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  buttons: { gap: 10 },
  label: { marginTop: 24, marginBottom: 6 },
  field: { minHeight: 50, borderRadius: 12, borderWidth: 1, borderColor: colors.separator },
  wrong: { borderColor: colors.danger, borderWidth: 1.5 },
  problem: { marginTop: 8 },
  button: { marginTop: 24 },
  note: { marginTop: 14, textAlign: 'center' },
  other: { minHeight: TOUCH, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: 6 },
  code: { marginTop: 28, flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  digit: { flex: 1, maxWidth: 64, height: 58, alignItems: 'center', justifyContent: 'center', borderRadius: 12, borderWidth: 1, borderColor: colors.separator, backgroundColor: colors.surfaceRaised },
  next: { borderWidth: 2, borderColor: colors.white },
  // The boxes show the digits. Android draws "transparent" text black, so this is almost transparent instead.
  typed: { ...StyleSheet.absoluteFill, color: 'rgba(0, 0, 0, 0.01)', backgroundColor: 'transparent', padding: 0 },
  // As high as the button that takes its place.
  wait: { minHeight: TOUCH, marginTop: 8, paddingVertical: 12 },
  again: { alignSelf: 'flex-start', minHeight: TOUCH, marginTop: 8, justifyContent: 'center' },
  confirm: { marginTop: 12 },
});
