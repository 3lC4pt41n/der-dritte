// ============================================================
// DER DRITTE – GFK Essence Card Component
// ============================================================
// Displays a structured essence card with up to 5 sections:
// Observation, Feelings, Needs, Common Ground, Next Step.
// Sections with null values are hidden (not shown as empty).

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { EssenceCard } from '../types';

interface GfkEssenceCardProps {
  card: EssenceCard;
}

interface SectionProps {
  icon: string;
  titleKey: string;
  content: string | null;
}

function Section({ icon, titleKey, content }: SectionProps) {
  const { t } = useTranslation();

  if (!content) return null;

  return (
    <View style={styles.section}>
      <Text style={styles.sectionHeader}>
        {icon} {t(titleKey)}
      </Text>
      <Text style={styles.sectionContent}>{content}</Text>
    </View>
  );
}

export default function GfkEssenceCard({ card }: GfkEssenceCardProps) {
  const { t } = useTranslation();

  const dateLabel = new Date(card.created_at).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  return (
    <View style={styles.card}>
      <Text style={styles.dateLabel}>{dateLabel}</Text>

      <Section icon="\u{1F50D}" titleKey="gfkEssence.observation" content={card.observation} />
      <Section icon="\u{1F49A}" titleKey="gfkEssence.myFeeling" content={card.my_feelings} />
      <Section icon="\u{1F331}" titleKey="gfkEssence.myNeed" content={card.my_needs} />
      <Section icon="\u{1F91D}" titleKey="gfkEssence.commonGround" content={card.common_ground} />
      <Section icon="\u{1F463}" titleKey="gfkEssence.nextStep" content={card.next_step} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginVertical: 8,
    marginHorizontal: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  dateLabel: {
    fontSize: 12,
    color: '#8E8E93',
    marginBottom: 12,
  },
  section: {
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E5E5EA',
  },
  sectionHeader: {
    fontSize: 12,
    fontWeight: '700',
    color: '#3C3C43',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  sectionContent: {
    fontSize: 15,
    color: '#1C1C1E',
    lineHeight: 22,
  },
});
