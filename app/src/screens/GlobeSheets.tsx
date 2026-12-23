import { useNavigation } from '@react-navigation/native';
import { useState } from 'react';
import { AnswerRow } from '../components/Answer';
import { EmptyState } from '../components/Messages';
import { Segments } from '../components/Segments';
import { BottomSheet } from '../components/Sheet';
import { text } from '../text';

type By = keyof typeof text.olderPhotos.by;
const BY = (Object.keys(text.olderPhotos.by) as By[]).map(id => ({ id, title: text.olderPhotos.by[id] }));

/** Task 4 adds the years, months and dates, and the button that adds them. */
export function OlderPhotosSheet() {
  const { goBack } = useNavigation();
  const [by, setBy] = useState<By>('year');
  return (
    <BottomSheet title={text.olderPhotos.title} body={text.olderPhotos.body} onClose={goBack}>
      <Segments options={BY} selected={by} onSelect={setBy} />
      <EmptyState icon="calendar" {...text.later} />
    </BottomSheet>
  );
}

/** Task 4 adds the years that have photos. */
export function YearMenuSheet() {
  const { goBack } = useNavigation();
  return (
    <BottomSheet title={text.yearMenu.title} onClose={goBack}>
      <AnswerRow title={text.yearMenu.all} selected onPress={goBack} />
    </BottomSheet>
  );
}
