'use client';
import { useFormContext } from 'react-hook-form';
import { academicLevels, degreeOptions, type RegistrationInput } from '@edupilot/validators';
import { FormField, SelectField } from './form-controls';
import s from './auth.module.css';

// Suggestions never limit what students can enter, including institutions outside the pilot.
const countryCodes =
  'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(
    ' ',
  );
const countryNames = new Intl.DisplayNames(['en'], { type: 'region' });
const countries = countryCodes.map((code) => countryNames.of(code) ?? code).sort();
export function AcademicInformationStep({ disabled }: { disabled: boolean }) {
  const {
    register,
    watch,
    formState: { errors },
  } = useFormContext<RegistrationInput>();
  const degree = watch('degree'),
    level = watch('level');
  return (
    <>
      <div className={s.grid}>
        <FormField
          id="country"
          label="Country"
          field={register('country')}
          error={errors.country?.message}
          autoComplete="country-name"
          placeholder="Select or enter your country"
          list="registration-countries"
          maxLength={80}
          disabled={disabled}
        />
        <FormField
          id="institution"
          label="University or institution"
          field={register('institution')}
          error={errors.institution?.message}
          autoComplete="organization"
          placeholder="Select or enter your institution"
          list="registration-institutions"
          maxLength={200}
          disabled={disabled}
        />
      </div>
      <datalist id="registration-countries">
        {countries.map((country) => (
          <option key={country} value={country} />
        ))}
      </datalist>
      <datalist id="registration-institutions">
        <option value="Federal University Dutse" />
      </datalist>
      <p className={s.hint}>
        Studying somewhere else? Enter any valid institution. Students from every country are
        welcome.
      </p>
      <div className={s.grid}>
        <FormField
          id="faculty"
          label="Faculty"
          field={register('faculty')}
          error={errors.faculty?.message}
          placeholder="e.g. Faculty of Science"
          maxLength={200}
          disabled={disabled}
        />
        <FormField
          id="department"
          label="Department or course of study"
          field={register('department')}
          error={errors.department?.message}
          placeholder="e.g. Computer Science"
          maxLength={200}
          disabled={disabled}
        />
        <SelectField
          id="degree"
          label="Degree/programme"
          field={register('degree')}
          error={errors.degree?.message}
          disabled={disabled}
        >
          <option value="">Select your programme</option>
          {degreeOptions.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </SelectField>
        <SelectField
          id="academic-level"
          label="Current academic level"
          field={register('level')}
          error={errors.level?.message}
          disabled={disabled}
        >
          <option value="">Select your level</option>
          {academicLevels.map((value) => (
            <option key={value} value={value}>
              {/^\d+$/.test(value) ? value + ' Level' : value}
            </option>
          ))}
        </SelectField>
        {degree === 'Other' && (
          <FormField
            id="degree-other"
            label="Your degree/programme"
            field={register('degreeOther')}
            error={errors.degreeOther?.message}
            placeholder="Enter your programme"
            maxLength={100}
            disabled={disabled}
          />
        )}
        {level === 'Other' && (
          <FormField
            id="level-other"
            label="Your academic level"
            field={register('levelOther')}
            error={errors.levelOther?.message}
            placeholder="Enter your current level"
            maxLength={100}
            disabled={disabled}
          />
        )}
      </div>
      <FormField
        id="graduation-year"
        label="Expected graduation year"
        field={register('graduationYear')}
        error={errors.graduationYear?.message}
        inputMode="numeric"
        placeholder="e.g. 2029"
        maxLength={4}
        disabled={disabled}
      />
    </>
  );
}
