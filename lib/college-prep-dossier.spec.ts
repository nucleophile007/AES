import { describe, expect, it } from 'vitest';
import { getCountryName, normalizeCountryCode } from './countries';
import {
  countWords,
  createEmptyDossier,
  getOverallProgress,
  getStepProgress,
  hasSectionContent,
  editableDossierSections,
  getBestAttempt,
  getCurrentGradeFromGraduationYear,
  getMissingFields,
  getPhase1Progress,
  getVisibleGradeLevels,
  hasCollegePrepAccess,
  isDossierSectionKey,
  normalizeDossier,
  numberInRange,
  resolveCurrentGrade,
  sanitizeDossierSection,
  validateGpaInput,
} from './college-prep-dossier';

describe('hasCollegePrepAccess', () => {
  it('is true for an active, unblocked College Prep enrollment among several programs', () => {
    expect(
      hasCollegePrepAccess([
        { program: 'Tutoring', isActive: true, access: 'unblocked' },
        { program: 'College Prep', isActive: true, access: 'unblocked' },
      ]),
    ).toBe(true);
  });

  it('is false without an active, unblocked College Prep enrollment', () => {
    expect(hasCollegePrepAccess([{ program: 'AES Champions', isActive: true, access: 'unblocked' }])).toBe(false);
    expect(hasCollegePrepAccess([{ program: 'College Prep', isActive: false, access: 'unblocked' }])).toBe(false);
    expect(hasCollegePrepAccess([{ program: 'College Prep', isActive: true, access: 'blocked' }])).toBe(false);
    expect(hasCollegePrepAccess(undefined)).toBe(false);
  });

  it('treats a missing access field as unblocked and ignores case/spacing', () => {
    expect(hasCollegePrepAccess([{ program: ' college prep ', isActive: true }])).toBe(true);
  });

  it('allows active, unblocked UACHIEVE College Prep students', () => {
    expect(hasCollegePrepAccess([{ program: ' UACHIEVE College Prep ', isActive: true, access: 'unblocked' }])).toBe(true);
  });
});

describe('current grade from graduation year', () => {
  it('rolls the school year over on Aug 1', () => {
    expect(getCurrentGradeFromGraduationYear(2028, new Date(2026, 11, 10))).toBe(11); // Dec 2026
    expect(getCurrentGradeFromGraduationYear(2028, new Date(2027, 6, 31))).toBe(11); // Jul 2027
    expect(getCurrentGradeFromGraduationYear(2028, new Date(2027, 7, 1))).toBe(12); // Aug 2027
  });

  it('falls back to the grade on the student record', () => {
    expect(resolveCurrentGrade({ graduationYear: '', fallbackGrade: '7' })).toBe(7);
    expect(resolveCurrentGrade({ graduationYear: null, fallbackGrade: 'Grade 10' })).toBe(10);
    expect(resolveCurrentGrade({ graduationYear: null, fallbackGrade: '' })).toBeNull();
  });

  it('only shows grades 9 up to the current grade', () => {
    expect(getVisibleGradeLevels(11)).toEqual(['9', '10', '11']);
    expect(getVisibleGradeLevels(7)).toEqual([]);
    expect(getVisibleGradeLevels(13)).toEqual(['9', '10', '11', '12']);
    expect(getVisibleGradeLevels(null)).toEqual(['9', '10', '11', '12']);
  });
});

describe('sanitizing', () => {
  it('validates GPA against its scale', () => {
    expect(sanitizeDossierSection('academics', { unweightedGpa: { value: '3.9', scale: '4' } }).unweightedGpa).toEqual({ value: '3.9', scale: '4' });
    expect(sanitizeDossierSection('academics', { unweightedGpa: { value: '4.6', scale: '4' } }).unweightedGpa.value).toBe('');
    expect(sanitizeDossierSection('academics', { weightedGpa: { value: '4.6', scale: '5' } }).weightedGpa.value).toBe('4.6');
    expect(sanitizeDossierSection('academics', { collegePrepGpa: { value: '93.25', scale: '100' } }).collegePrepGpa.value).toBe('93.25');
    expect(sanitizeDossierSection('academics', { unweightedGpa: { value: '3.9', scale: '7' } }).unweightedGpa.scale).toBe('');
    expect(validateGpaInput('4.2', '4')).toMatch(/0 to 4/);
    expect(validateGpaInput('3.2', '')).toBe('Choose a scale');
    expect(validateGpaInput('3.2', '4')).toBeNull();
  });

  it('computes SAT totals and range-checks scores', () => {
    const t = sanitizeDossierSection('testing', {
      status: 'taken',
      testType: 'SAT',
      attempts: [
        { id: 'a', test: 'ACT', date: '2026-03-07', readingWriting: '720', math: '760', total: '9999' },
        { id: 'b', date: '2026-05-02', readingWriting: '900', math: '700' },
      ],
    });
    expect(t.attempts[0]).toMatchObject({ test: 'SAT', total: '1480', english: '' });
    expect(t.attempts[1]).toMatchObject({ readingWriting: '', total: '' });
  });

  it('keeps ACT composite as entered and drops attempts when not taken', () => {
    const act = sanitizeDossierSection('testing', { status: 'taken', testType: 'ACT', attempts: [{ english: '34', math: '35', reading: '36', science: '33', total: '35' }] });
    expect(act.attempts[0]).toMatchObject({ test: 'ACT', total: '35', readingWriting: '' });
    const none = sanitizeDossierSection('testing', { status: 'not_taken', testType: 'SAT', attempts: [{ total: '1500' }] });
    expect(none).toEqual({ status: 'not_taken', testType: '', attempts: [] });
  });

  it('cleans coursework rows and AP/IB scores by program', () => {
    const c = sanitizeDossierSection('coursework', {
      years: { '9': { courses: [{ subject: 'Biology', sem1Percent: '104', finalPercent: '95.5' }], gpaUnweighted: '3.8' } },
      apIbCompleted: [
        { program: 'AP', subject: 'AP Chem', gradeLevel: '10', score: '6' },
        { program: 'IB', subject: 'IB History', gradeLevel: '10', score: '6' },
      ],
      apIbPlannedTotal: '8',
    });
    expect(c.years['9'].courses[0]).toMatchObject({ subject: 'Biology', sem1Percent: '', finalPercent: '95.5' });
    expect(c.years['10'].courses).toEqual([]);
    expect(c.apIbCompleted.map((r) => r.score)).toEqual(['', '6']);
    expect(c.apIbPlannedTotal).toBe('8');
  });

  it('rejects bad dates, links and unsafe ids', () => {
    expect(sanitizeDossierSection('personal', { dateOfBirth: '2010-02-31' }).dateOfBirth).toBe('');
    expect(sanitizeDossierSection('personal', { contactNumber: '(408) 555-0123<script>' }).contactNumber).toBe('(408) 555-0123');
    const ex = sanitizeDossierSection('extracurriculars', { clubs: [{ id: '<x>', activity: 'Robotics', evidenceLink: 'javascript:alert(1)', priority: '11' }] });
    expect(ex.clubs[0].id).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(ex.clubs[0]).toMatchObject({ activity: 'Robotics', evidenceLink: '', priority: '' });
  });

  it('normalizes old or partial rows into the full shape', () => {
    const d = normalizeDossier({ academics: { gpaUnweighted: '3.9', highSchoolName: 'Lincoln High' }, collegeList: [{ name: 'MIT' }] });
    expect(d.academics.highSchoolName).toBe('Lincoln High');
    expect(d.academics.unweightedGpa).toEqual({ value: '', scale: '' });
    expect(d).not.toHaveProperty('collegeList');
    expect(d.collegePreferences.schools).toHaveLength(5);
  });

  it('numberInRange handles edge cases', () => {
    expect(numberInRange('3.456', 0, 4)).toBe('3.46');
    expect(numberInRange('1e3', 0, 5000)).toBe('');
    expect(numberInRange('12.5', 0, 36, { integer: true })).toBe('');
  });
});

describe('Phase 1 completeness', () => {
  const now = new Date(2026, 11, 10);
  const complete = () =>
    normalizeDossier({
      personal: { firstName: 'Asha', lastName: 'Rao', gender: 'Female', dateOfBirth: '2010-04-02', contactNumber: '4085550123', city: 'San Jose', state: 'CA', country: 'United States' },
      academics: { highSchoolName: 'Lincoln', schoolDistrict: 'SJUSD', graduationYear: '2028', unweightedGpa: { value: '3.9', scale: '4' } },
      testing: { status: 'not_taken' },
      coursework: { years: ['9', '10', '11'].reduce((acc, g) => ({ ...acc, [g]: { courses: [{ subject: `Course ${g}` }] } }), {}) },
    });

  it('is complete when every required field is there', () => {
    expect(getPhase1Progress(complete(), { now })).toMatchObject({ completed: 4, total: 4, percent: 100, isComplete: true });
  });

  it('lists what is missing', () => {
    const d = complete();
    d.personal.city = '';
    d.coursework.years['11'].courses = [];
    expect(getMissingFields(d, 'personal', { now })).toEqual(['City']);
    expect(getMissingFields(d, 'coursework', { now })).toEqual(['Grade 11 courses']);
    expect(getPhase1Progress(d, { now }).percent).toBe(50);
  });

  it('does not default blank or unknown countries to US', () => {
    expect(createEmptyDossier().personal.country).toBe('');
    expect(normalizeCountryCode('')).toBe('');
    expect(normalizeCountryCode('Not a Country')).toBe('');
    expect(normalizeCountryCode('India')).toBe('IN');
    expect(normalizeCountryCode(' in ')).toBe('IN');
    expect(normalizeCountryCode('United States')).toBe('US');
    expect(normalizeCountryCode('USA')).toBe('US');
    expect(getCountryName('US')).toBe('United States');
    expect(getCountryName('IN')).toBe('India');
    expect(getCountryName('')).toBe('');

    const d = complete();
    d.personal.country = normalizeCountryCode('');
    expect(getMissingFields(d, 'personal', { now })).toEqual(['Country']);
  });

  it('needs a scored attempt when tests are taken', () => {
    const d = complete();
    d.testing = { status: 'taken', testType: 'SAT', attempts: [] };
    expect(getMissingFields(d, 'testing', { now })).toEqual(['At least one attempt with date and score']);
  });

  it('picks the best attempt per test', () => {
    const t = sanitizeDossierSection('testing', {
      status: 'taken',
      testType: 'Both',
      attempts: [
        { test: 'SAT', readingWriting: '650', math: '700' },
        { test: 'SAT', readingWriting: '720', math: '760' },
        { test: 'ACT', total: '33' },
      ],
    });
    expect(getBestAttempt(t, 'SAT')?.total).toBe('1480');
    expect(getBestAttempt(t, 'ACT')?.total).toBe('33');
  });
});

describe('sections', () => {
  it('only Phase 1 is editable until Phase 2 is switched on', () => {
    expect(editableDossierSections(false)).toEqual(['personal', 'academics', 'testing', 'coursework']);
    expect(editableDossierSections(true)).toContain('extracurriculars');
    expect(isDossierSectionKey('counselorNotes')).toBe(true);
    expect(isDossierSectionKey('__proto__')).toBe(false);
    expect(createEmptyDossier().coursework.years['12'].courses).toEqual([]);
  });
});

describe('Phase 2 completeness', () => {
  const base = () => createEmptyDossier();

  it('requires major, the Yes/No question and a top activity', () => {
    const d = base();
    expect(getMissingFields(d, 'majorCareer')).toHaveLength(3);
    d.majorCareer = { primaryMajors: 'CS', secondaryMajors: '', majorDictatesSelection: 'Yes', topActivities: ['Robotics', '', ''] };
    expect(getMissingFields(d, 'majorCareer')).toEqual([]);
  });

  it('requires one activity and the varsity answer', () => {
    const d = normalizeDossier({ extracurriculars: { clubs: [{ activity: 'Debate' }], athletics: { isVarsity: 'No' } } });
    expect(getMissingFields(d, 'extracurriculars')).toEqual([]);
    d.extracurriculars.clubs = [];
    expect(getMissingFields(d, 'extracurriculars')).toEqual(['At least one club, leadership or service activity']);
  });

  it('requires a school and all 8 criteria ranked', () => {
    const ranks = { majors: '1', neighborhood: '2', diversity: '3', location: '4', studentLife: '5', cost: '6', prestige: '7', size: '8' };
    const d = normalizeDossier({ collegePreferences: { schools: ['Stanford'], criteriaRanking: ranks } });
    expect(getMissingFields(d, 'collegePreferences')).toEqual([]);
    d.collegePreferences.criteriaRanking.size = '';
    expect(getMissingFields(d, 'collegePreferences')).toEqual(['Rank all 8 criteria']);
  });

  it('never blocks on optional sections, and counts step progress from required ones', () => {
    const d = base();
    expect(getMissingFields(d, 'projects')).toEqual([]);
    expect(getMissingFields(d, 'counselorNotes')).toEqual([]);
    expect(hasSectionContent(d, 'counselorNotes')).toBe(false);
    d.counselorNotes.notes = 'Hi';
    expect(hasSectionContent(d, 'counselorNotes')).toBe(true);
    expect(getStepProgress(d, 1)).toMatchObject({ completed: 0, total: 1 }); // majorCareer only (projects optional)
    expect(getStepProgress(d, 3)).toMatchObject({ completed: 0, total: 1 }); // collegePreferences only
    expect(getOverallProgress(d).total).toBe(7);
  });

  it('counts words', () => {
    expect(countWords('  Led a team   of 12 ')).toBe(5);
    expect(countWords('')).toBe(0);
  });
});
