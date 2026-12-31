import Link from 'next/link'
import { pageOf } from '@/lib/links'
import { redirect } from 'next/navigation'

import { Picture as Shown } from '@/components/public/picture'
import { RemoveButton } from '@/components/remove-button'
import { PictureUpload } from '@/components/settings/picture-upload'
import { Empty, Labelled, Section } from '@/components/ui/fields'
import { Input } from '@/components/ui/input'
import { SaveForm } from '@/components/ui/save-form'
import { rows, session } from '@/lib/session'
import { STARTERS } from '@/lib/starters'
import type { Picture, Question, Topic } from '@/lib/types'

import { addStarters, removePicture, removeQuestion, removeTopic, saveQuestion, saveTopic } from './actions'

export default async function WebsiteSettings() {
  const { backend, practice, isOwner } = await session()
  if (!isOwner) redirect('/dashboard/settings/hours')
  const [topicsResult, questionsResult, picturesResult] = await Promise.all([
    backend.from('topics').select('*').order('position').order('created_at'),
    backend.from('questions').select('*').order('created_at'),
    backend.from('pictures').select('id, professional_id, caption, width, height').is('professional_id', null).order('created_at'),
  ])
  const topics = rows<Topic>(topicsResult)
  const questions = rows<Question>(questionsResult)
  const pictures = rows<Picture>(picturesResult)
  const names = new Set(topics.map((one) => one.name))

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <div className="space-y-6">
        <Section title="Problems you treat" about="Each one gets its own page, which people can also find on Google.">
          {topics.length ? (
            <ul className="divide-y">
              {topics.map((topic) => (
                <li key={topic.id}>
                  <details>
                    <summary className="flex cursor-pointer items-center justify-between gap-4 px-4 py-3.5 sm:px-5"><span className="font-semibold">{topic.name}</span><span className={`text-sm ${topic.is_shown ? 'text-muted-foreground' : 'font-semibold text-brand-gold-dark'}`}>{topic.is_shown ? 'On your page' : 'Draft, not shown'}</span></summary>
                    <div className="space-y-5 border-t bg-muted/30 p-4 sm:p-5">
                      <TopicForm topic={topic} />
                      <div className="flex items-center justify-between gap-4">
                        {topic.is_shown && practice.is_published ? <Link href={pageOf(practice.slug, `/treats/${topic.slug}`)} target="_blank" className="text-sm font-semibold underline">See the page</Link> : <span />}
                        <RemoveButton action={removeTopic.bind(null, topic.id)} label={`Remove ${topic.name}`} />
                      </div>
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          ) : <Empty>Nothing here yet. Start from our drafts, or write your own.</Empty>}
          <details className="border-t" open={!topics.length}>
            <summary className="cursor-pointer px-4 py-3.5 font-semibold sm:px-5">Start from a draft</summary>
            <div className="border-t p-4 sm:p-5">
              <SaveForm action={addStarters} submit="Add as drafts">
                {STARTERS.map((group) => (
                  <fieldset key={group.kind}>
                    <legend className="mb-2 text-sm font-semibold">{group.kind}</legend>
                    <div className="grid gap-x-6 gap-y-2 sm:grid-cols-2">{group.topics.map((one) => <label key={one.name} className="flex items-center gap-3 text-sm leading-7"><input type="checkbox" name="topic" value={one.name} disabled={names.has(one.name)} />{one.name}{names.has(one.name) ? <span className="text-muted-foreground">added</span> : null}</label>)}</div>
                  </fieldset>
                ))}
                <p className="text-sm leading-6 text-muted-foreground">We wrote these in general terms. You are responsible for what your page says, so nothing is shown until you have read it. Put them in your own words too: Google shows a page less when other clinics have the same text.</p>
              </SaveForm>
            </div>
          </details>
          <details className="border-t"><summary className="cursor-pointer px-4 py-3.5 font-semibold sm:px-5">Write your own</summary><div className="border-t p-4 sm:p-5"><TopicForm /></div></details>
        </Section>

        <Section title="Questions people ask" about="Paying, moving a visit, home visits and privacy are answered for you, from your settings.">
          {questions.length ? (
            <ul className="divide-y">
              {questions.map((one) => (
                <li key={one.id}><details><summary className="cursor-pointer px-4 py-3.5 font-semibold sm:px-5">{one.question}</summary><div className="space-y-4 border-t bg-muted/30 p-4 sm:p-5"><QuestionForm question={one} /><RemoveButton action={removeQuestion.bind(null, one.id)} label={`Remove ${one.question}`} /></div></details></li>
              ))}
            </ul>
          ) : null}
          <details className={questions.length ? 'border-t' : ''} open={!questions.length}><summary className="cursor-pointer px-4 py-3.5 font-semibold sm:px-5">Add a question</summary><div className="border-t p-4 sm:p-5"><QuestionForm /></div></details>
        </Section>
      </div>

      <Section title="Pictures of the clinic" about="Up to 12. The first one is the largest.">
        <div className="space-y-5 p-4 sm:p-5">
          {pictures.length ? <ul className="grid grid-cols-2 gap-3">{pictures.map((one) => <li key={one.id} className="space-y-1.5"><Shown id={one.id} alt={one.caption || 'Clinic'} className="aspect-[4/3] w-full rounded-lg" /><div className="flex items-center justify-between gap-2 text-xs"><span className="truncate text-muted-foreground">{one.caption}</span><RemoveButton action={removePicture.bind(null, one.id)} label={`Remove ${one.caption || 'this picture'}`} /></div></li>)}</ul> : null}
          <PictureUpload label="Add a picture" captions />
          <p className="text-sm leading-6 text-muted-foreground">Show the rooms and the equipment. Don’t show patients, or pictures from before and after a treatment.</p>
        </div>
      </Section>
    </div>
  )
}

function TopicForm({ topic }: { topic?: Topic }) {
  return (
    <SaveForm action={saveTopic.bind(null, topic?.id ?? null)} submit={topic ? 'Save' : 'Add'}>
      <Labelled label="Name"><Input name="name" required maxLength={60} defaultValue={topic?.name} placeholder="Knee pain" /></Labelled>
      <Labelled label="In one line"><Input name="summary" maxLength={200} defaultValue={topic?.summary} /></Labelled>
      <Labelled label="About it" hint="What it is and how you treat it. Leave an empty line between paragraphs. Don’t promise a result."><textarea name="about" rows={7} maxLength={2000} defaultValue={topic?.about} /></Labelled>
      <Labelled label="What happens at the visits" hint="One step on each line, up to 8."><textarea name="steps" rows={4} defaultValue={topic?.steps.join('\n')} /></Labelled>
      <Labelled label="When not to wait" hint="Signs that need a hospital. Shown in a box with the emergency number."><textarea name="urgent" rows={2} maxLength={600} defaultValue={topic?.urgent} /></Labelled>
      <label className="flex items-start gap-3 text-sm leading-6"><input type="checkbox" name="is_shown" className="mt-1" defaultChecked={topic?.is_shown} />I have read this and agree with it. Show it on our page.</label>
    </SaveForm>
  )
}

function QuestionForm({ question }: { question?: Question }) {
  return (
    <SaveForm action={saveQuestion.bind(null, question?.id ?? null)} submit={question ? 'Save' : 'Add'}>
      <Labelled label="Question"><Input name="question" required maxLength={160} defaultValue={question?.question} placeholder="Is there parking?" /></Labelled>
      <Labelled label="Answer"><textarea name="answer" rows={3} required maxLength={1000} defaultValue={question?.answer} /></Labelled>
    </SaveForm>
  )
}
