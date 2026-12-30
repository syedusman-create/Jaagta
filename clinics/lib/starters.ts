import type { Topic } from '@/lib/types'

export type Starter = Pick<Topic, 'name' | 'summary' | 'about' | 'steps' | 'urgent'>

// Plain drafts to start from. They stay hidden until a professional has read and agreed with them.
export const STARTERS: { kind: string; topics: Starter[] }[] = [
  {
    kind: 'Physiotherapy',
    topics: [
      {
        name: 'Knee pain', summary: 'Pain on stairs, after sitting, after a fall or a sports injury.',
        about: 'Knee pain has many causes: a strain, an old injury, wear in the joint, or weak muscles around it. The same pain can need very different care, so the first visit is about finding out what is behind yours.\n\nTreatment is mostly guided exercise, matched to what your knee can do today and made harder as it gets stronger.',
        steps: ['We ask when it hurts and what you want to get back to', 'We test how the knee moves, how strong the leg is and how you walk', 'You learn a few exercises that suit you now', 'At each visit we check the change and adjust the exercises'],
        urgent: 'You can’t put weight on the leg, the knee is hot and very swollen, it looks out of shape after an injury, or you also have a fever.',
      },
      {
        name: 'Back and neck pain', summary: 'A stiff neck, a sore lower back, or pain that travels into an arm or leg.',
        about: 'Most back and neck pain comes from muscles and joints, and staying gently active usually helps more than resting in bed.\n\nWe look at how you move, sit, work and sleep, because these often keep the pain going. You get exercises, and practical changes for your day.',
        steps: ['We ask about the pain, your work and your day', 'We test movement, strength and feeling in the arms or legs', 'You learn exercises and easier ways to sit, lift and sleep', 'We review them and build up what you can do'],
        urgent: 'You lose control of your bladder or bowels, feel numb between the legs, get weaker in an arm or leg, or the pain followed a serious fall or accident.',
      },
      {
        name: 'Recovery after surgery', summary: 'Getting moving again after a joint replacement, ligament repair or fracture.',
        about: 'After an operation, the joint gets stiff and the muscles lose strength quickly. Physiotherapy helps you return to walking, stairs and daily work, step by step.\n\nWe follow the instructions of your surgeon. Please have your discharge papers ready at the first visit.',
        steps: ['We read your surgeon’s instructions and look at the scar, swelling and movement', 'We agree what is safe to do this week', 'You practise movement, strength and walking', 'We move to the next stage when you and the joint are ready'],
        urgent: 'The wound opens, leaks or gets redder, you have a fever, one calf is swollen and painful, or you have chest pain or trouble breathing.',
      },
      {
        name: 'Frozen shoulder', summary: 'A painful, stiff shoulder that makes dressing and reaching hard.',
        about: 'A frozen shoulder gets painful first and stiff later. It often takes many months to settle, and it is more common in people with diabetes.\n\nTreatment depends on the stage. While it is very painful we keep things gentle, and later we work on getting the movement back.',
        steps: ['We check which movements are lost, and how irritable the shoulder is', 'We explain the stage you are in and what to expect', 'You get gentle exercises for home', 'We stretch and strengthen more as the pain settles'],
        urgent: 'The shoulder looks out of shape after a fall, the joint is hot and red with a fever, or you have pain in the chest or left arm with sweating or breathlessness.',
      },
      {
        name: 'Sports injuries', summary: 'Sprains, strains and overuse, and a safe return to your sport.',
        about: 'Going back too early is a common reason for a second injury. We work out what was hurt, let it settle, and then rebuild strength and speed for your own sport.',
        steps: ['We go through how the injury happened and test the area', 'We tell you what you can keep doing while it heals', 'You build strength, balance and control', 'We test movements from your sport before you go back fully'],
        urgent: 'You heard a crack and can’t use the limb, it looks out of shape, it is numb or cold, or you hit your head and feel sick, confused or sleepy.',
      },
      {
        name: 'Recovery after a stroke', summary: 'Practising sitting, standing, walking and using the arm again.',
        about: 'Practice, repeated often, helps people regain movement after a stroke. We set small goals with you and your family, such as getting out of bed or walking to the bathroom.\n\nThe family learns how to help safely between visits.',
        steps: ['We see what you can do on your own and where you need help', 'We agree on goals that matter at home', 'You practise them, with support', 'We show your family how to help and make the home safer'],
        urgent: 'The face droops, an arm or leg suddenly gets weak, or speech is suddenly unclear. This can be a new stroke, and every minute counts.',
      },
    ],
  },
  {
    kind: 'Dentistry',
    topics: [
      {
        name: 'Toothache', summary: 'Pain when you bite, with hot or cold, or that keeps you awake.',
        about: 'Toothache can come from decay, a crack, a gum infection or a tooth that is coming through. Painkillers hide it but don’t remove the cause.\n\nWe find the tooth and the reason first, and then explain what can be done and what each choice costs.',
        steps: ['We ask when it hurts and look at the tooth and gum', 'We take an X-ray if it is needed', 'We explain the cause and your choices', 'We ease the pain, and plan the rest of the treatment'],
        urgent: 'Your face or neck is swelling, you have a fever, or you find it hard to swallow, breathe or open your mouth.',
      },
      {
        name: 'Cleaning and gum care', summary: 'Bleeding gums, tartar and bad breath.',
        about: 'Gums that bleed are often a sign of gum disease. Early on it can be turned around with cleaning and better brushing. Left alone, it can loosen the teeth.',
        steps: ['We measure the gums and look for tartar', 'We clean above and just below the gum line', 'We show you how to brush and clean between your teeth', 'We tell you when to come for the next check'],
        urgent: 'Bleeding doesn’t stop, or the gum is swollen with pus and you have a fever.',
      },
      {
        name: 'Fillings', summary: 'Repairing a tooth with decay or a small break.',
        about: 'A filling replaces the damaged part of a tooth. The earlier decay is treated, the more of the tooth can be kept.',
        steps: ['We check how deep the decay is', 'We numb the tooth if it is needed', 'We remove the decay and fill the tooth', 'We check your bite before you leave'],
        urgent: '',
      },
      {
        name: 'Root canal treatment', summary: 'Keeping a tooth when the nerve inside is infected.',
        about: 'When decay reaches the nerve, the inside of the tooth has to be cleaned and sealed. The tooth is numbed first. It often takes more than one visit, and many teeth need a cap afterwards.',
        steps: ['We confirm the problem with tests and an X-ray', 'We numb the tooth and clean the canals', 'We seal it, at the same or a later visit', 'We protect the tooth, usually with a cap'],
        urgent: 'Swelling spreads to your eye, jaw or neck, or you have a fever and feel unwell.',
      },
      {
        name: 'Missing teeth', summary: 'Bridges, dentures and implants, compared for your case.',
        about: 'A gap can make chewing harder, and the teeth beside it can move. There is usually more than one way to fill it. They differ in cost, time and care, and we go through them with you.',
        steps: ['We examine the gap, the gums and the teeth around it', 'We compare the choices, with the cost of each', 'You decide at home, without hurry', 'We plan the visits you need'],
        urgent: '',
      },
      {
        name: 'Children’s teeth', summary: 'First visits, decay, and teeth that come in crooked.',
        about: 'A short, calm first visit helps a child get used to the dentist. We look at how the teeth are coming in, and show you how to brush them.',
        steps: ['Your child sits with you while we have a look', 'We count and check the teeth', 'We talk about brushing, sweets and drinks', 'We treat what is needed at a pace the child can manage'],
        urgent: 'A grown-up tooth is knocked out: keep it in milk and come at once, or go to a hospital if there are other injuries.',
      },
    ],
  },
]
