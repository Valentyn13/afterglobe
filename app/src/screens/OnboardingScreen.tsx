import { StackActions } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { ReactNode } from 'react';
import { Image, StyleSheet, View, type ImageSourcePropType, type ViewStyle } from 'react-native';
import { AnswerPhoto, AnswerRow } from '../components/Answer';
import { Earth, EarthDot, EarthPhoto } from '../components/Earth';
import { Fade } from '../components/Fade';
import { OnboardingHeader, PicturePage, QuestionPage } from '../components/FirstLaunch';
import { Icon } from '../components/Icon';
import { PhotoTile } from '../components/PhotoTile';
import { Txt } from '../components/Txt';
import { usePictureRoom } from '../components/usePictureRoom';
import { useRoom } from '../components/useRoom';
import { getSettings, saveSettings, useSettings, type Answers } from '../data/settings';
import type { RootParams } from '../navigation/routes';
import { text } from '../text';
import { colors, keptGlow } from '../theme/theme';

const STEPS = 8;
/** Where the Earth starts on the last step. */
const LOW = 520;
const words = text.onboarding;

const PLACES: Record<NonNullable<Answers['miss']>, ImageSourcePropType> = {
  beach: require('../../assets/photos/portugal-cove.jpg'),
  street: require('../../assets/photos/lviv-evening-street.jpg'),
  view: require('../../assets/photos/rome-aerial.jpg'),
  cafe: require('../../assets/photos/coffee-table.jpg'),
};

/** The photos on steps 6 and 7. */
const TO_KEEP: Record<NonNullable<Answers['miss']>, ImageSourcePropType[]> = {
  beach: [
    require('../../assets/photos/portugal-beach.jpg'),
    require('../../assets/photos/portugal-sunset.jpg'),
    require('../../assets/photos/portugal-cove.jpg'),
    require('../../assets/photos/lisbon-bridge.jpg'),
  ],
  street: [
    require('../../assets/photos/lviv-evening-street.jpg'),
    require('../../assets/photos/lviv-street-day.jpg'),
    require('../../assets/photos/lisbon-street-bica.jpg'),
    require('../../assets/photos/rome-trastevere.jpg'),
  ],
  view: [
    require('../../assets/photos/rome-aerial.jpg'),
    require('../../assets/photos/lisbon-view.jpg'),
    require('../../assets/photos/lviv-aerial.jpg'),
    require('../../assets/photos/lviv-hills.jpg'),
  ],
  cafe: [
    require('../../assets/photos/coffee-latte.jpg'),
    require('../../assets/photos/coffee-table.jpg'),
    require('../../assets/photos/lisbon-nata.jpg'),
    require('../../assets/photos/lviv-rain.jpg'),
  ],
};

const save = (change: Answers) => saveSettings({ answers: { ...getSettings().answers, ...change } });
const list = <Id extends string>(answers: Record<Id, string>) => Object.entries(answers) as [Id, string][];

export function OnboardingScreen({ navigation, route }: NativeStackScreenProps<RootParams, 'Onboarding'>) {
  const { step } = route.params;
  const { answers, account } = useSettings();
  const miss = answers.miss ?? 'beach';
  const { sideways, height } = useRoom();
  const finish = () => (account ? navigation.navigate('PhotoAccess') : navigation.navigate('Email', { isNew: true }));
  const next = () => {
    // A second quick tap must not open the next step twice.
    if (!navigation.isFocused()) return;
    if (step < STEPS) navigation.dispatch(StackActions.push('Onboarding', { step: step + 1 }));
    else finish();
  };
  const skip = () => {
    // The app offers older photos only to users who asked for them.
    save({ older: undefined });
    finish();
  };
  const header = <OnboardingHeader step={step} of={STEPS} onSkip={skip} />;
  const page = { header, onPress: next, button: text.continue };
  const question = (answered: unknown) => ({ header, button: { title: text.continue, onPress: next, disabled: answered == null } });

  switch (step) {
    case 1:
      return <PicturePage {...page} {...words.place} picture={<TramPicture />} above={<WhereAndWhen />} gap={58} shaded />;
    case 2:
      return (
        <QuestionPage {...question(answers.miss)} title={words.miss.title} body={words.miss.body}>
          <Pairs grow style={sideways ? styles.placesSideways : styles.places}>
            {list(words.miss.answers).map(([id, title]) => (
              <AnswerPhoto key={id} title={title} photo={PLACES[id]} selected={answers.miss === id} onPress={() => save(id === answers.miss ? {} : { miss: id, keep: undefined })} />
            ))}
          </Pairs>
        </QuestionPage>
      );
    case 3:
      return (
        <QuestionPage {...question(answers.who)} belowPicture picture={<TopPicture photo={PLACES[miss]} />} title={words.who.title} body={words.who.body[miss]}>
          <Rows answers={words.who.answers} selected={answers.who} onSelect={who => save({ who })} />
        </QuestionPage>
      );
    case 4:
      return (
        <PicturePage
          {...page}
          title={words.map.title}
          body={words.map.body}
          above={<Txt kind="footnoteStrong" color="textSecondary" style={styles.example}>{words.map.example}</Txt>}
          picture={
            <Earth>
              <Dots />
              <EarthDot count={43} size={34} left={143} top={438} />
              <EarthDot count={126} size={42} left={76} top={444} />
            </Earth>
          }
          gap={40}
        />
      );
    case 5: {
      const reply = answers.looked && words.looked.replies[answers.looked];
      return (
        <QuestionPage {...question(answers.looked)} title={words.looked.title} body={words.looked.body}>
          <Rows answers={words.looked.answers} selected={answers.looked} onSelect={looked => save({ looked })} />
          {reply && (
            <View accessibilityLiveRegion="polite" style={styles.reply}>
              <Txt kind="title">{reply.title}</Txt>
              <Txt color="textSecondary">{reply.body}</Txt>
            </View>
          )}
        </QuestionPage>
      );
    }
    case 6:
      return (
        <QuestionPage
          header={header}
          title={words.keep.title}
          body={words.keep.body}
          button={{ title: words.keep.button, kind: 'kept', onPress: next, disabled: answers.keep == null }}>
          <Pairs style={sideways ? { ...styles.toKeepSideways, maxWidth: height - 100 } : styles.toKeep}>
            {TO_KEEP[miss].map((photo, i) => (
              <PhotoTile key={i} photo={photo} label={words.keep.photo(i + 1)} state={answers.keep === i ? 'kept' : 'normal'} onPress={() => save({ keep: i })} style={styles.keepTile} />
            ))}
          </Pairs>
        </QuestionPage>
      );
    case 7:
      return (
        <PicturePage
          {...page}
          title={words.lights.title}
          body={words.lights.body}
          picture={
            <Earth>
              <Dots />
              <View style={styles.glow} />
              <EarthPhoto photo={TO_KEEP[miss][answers.keep ?? 0]} size={56} kept={1} left={73} top={422} />
              <Txt kind="footnoteStrong" allowFontScaling={false} style={styles.memory}>
                {`${words.miss.answers[miss]}, ${words.lights.with[answers.who ?? 'me']}`}
              </Txt>
            </Earth>
          }
          gap={79}
        />
      );
    default:
      return (
        <QuestionPage
          {...question(answers.older)}
          button={{ ...question(answers.older).button, title: account ? text.continue : words.older.button }}
          title={words.older.title}
          body={words.older.body}
          picture={
            <Earth top={LOW} middle={LOW + 80}>
              <Fade stops={[[0, 1], [0.12, 0.15], [1, 0.55]]} style={styles.lowFade} />
            </Earth>
          }>
          <Rows answers={words.older.answers} selected={answers.older} onSelect={older => save({ older })} />
        </QuestionPage>
      );
  }
}

function Rows<Id extends string>({ answers, selected, onSelect }: { answers: Record<Id, string>; selected?: Id; onSelect: (id: Id) => void }) {
  const { sideways } = useRoom();
  return (
    <View accessibilityRole="radiogroup" style={[styles.rows, sideways && styles.rowsSideways]}>
      {list(answers).map(([id, title]) => (
        <AnswerRow key={id} title={title} selected={id === selected} onPress={() => onSelect(id)} />
      ))}
    </View>
  );
}

/** Four things in two rows. */
function Pairs({ children, style, grow }: { children: ReactNode[]; style: ViewStyle & { gap: number }; grow?: boolean }) {
  const row = [styles.pair, grow && styles.grow, { gap: style.gap }];
  return (
    <View style={style}>
      <View style={row}>{children.slice(0, 2)}</View>
      <View style={row}>{children.slice(2)}</View>
    </View>
  );
}

function TramPicture() {
  const { height, sideways } = usePictureRoom();
  return (
    <>
      <Image source={require('../../assets/photos/lisbon-tram-bloom.jpg')} resizeMode="cover" style={[styles.top, { height: sideways ? height : height * 0.82 }]} />
      <Fade stops={[[0, 0.72], [1, 0]]} style={styles.statusFade} />
      {!sideways && <Fade stops={[[0, 0], [0.42, 0.94], [0.6, 1], [1, 1]]} style={[styles.toBottom, { top: height * 0.446 }]} />}
    </>
  );
}

function TopPicture({ photo }: { photo: ImageSourcePropType }) {
  const { height, sideways } = usePictureRoom();
  if (sideways) {
    return (
      <>
        <Image source={photo} resizeMode="cover" style={[styles.top, { height }]} />
        <Fade stops={[[0, 0.6], [0.25, 0.3], [0.6, 0.86], [1, 1]]} style={styles.all} />
      </>
    );
  }
  const size = Math.max(160, height - 522);
  return (
    <>
      <Image source={photo} resizeMode="cover" style={[styles.top, { height: size }]} />
      <Fade stops={[[0, 0.72], [1, 0]]} style={styles.statusFade} />
      <Fade stops={[[0, 0], [1, 1]]} style={[styles.photoEnd, { top: size - 160 }]} />
    </>
  );
}

function WhereAndWhen() {
  return (
    <View style={styles.where}>
      <Icon name="pin" />
      <View>
        <Txt kind="subheadStrong">{words.place.where}</Txt>
        <Txt kind="footnote" color="textSecondary">{words.place.when}</Txt>
      </View>
    </View>
  );
}

/** The groups that screens 4 and 7 share. */
function Dots() {
  return (
    <>
      <EarthDot count={97} size={34} left={95} top={254} />
      <EarthDot count={9} size={34} left={218} top={302} />
      <EarthDot count={61} size={34} left={151} top={380} />
      <EarthDot count={214} size={48} left={250} top={360} />
      <EarthDot count={88} size={38} left={203} top={431} />
      <EarthDot count={52} size={34} left={283} top={474} />
    </>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  pair: { flexDirection: 'row' },
  // As tall as in the design where there is room, and lower on small phones.
  places: { flexGrow: 1, minHeight: 330, maxHeight: 435, marginTop: 22, gap: 11 },
  placesSideways: { flexGrow: 1, minHeight: 250, gap: 11 },
  toKeepSideways: { width: '100%', alignSelf: 'center', gap: 7 },
  toKeep: { marginTop: 24, gap: 7 },
  keepTile: { flex: 1 },
  rows: { marginTop: 24, gap: 10 },
  rowsSideways: { marginTop: 0 },
  reply: { marginTop: 26, gap: 6 },
  example: { marginBottom: 8 },
  where: {
    alignSelf: 'flex-start',
    marginBottom: 26,
    minHeight: 56,
    paddingLeft: 14,
    paddingRight: 18,
    paddingVertical: 8,
    gap: 11,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.glassEdge,
    backgroundColor: colors.glass,
    flexDirection: 'row',
    alignItems: 'center',
  },
  top: { position: 'absolute', top: 0, width: '100%' },
  statusFade: { top: 0, height: 150 },
  toBottom: { bottom: 0 },
  all: { top: 0, bottom: 0 },
  photoEnd: { height: 162 },
  lowFade: { top: LOW, bottom: 0 },
  glow: {
    position: 'absolute',
    left: -14,
    top: 335,
    width: 230,
    height: 230,
    backgroundImage: keptGlow,
  },
  memory: { position: 'absolute', left: 24, top: 488 },
});
