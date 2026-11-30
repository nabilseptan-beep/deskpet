# بيسمع كلمة النداء طول الوقت بمحرك التعرف على الكلام بتاع ويندوز نفسه (على الجهاز، من غير نت).
# بيكتب سطر على stdout لكل حاجة اتعرف عليها: "WAKE|الثقة|الكلمة" لكلمة النداء (والبرنامج ساعتها يبدأ يسجّل الطلب)،
# و"other|الثقة|الجملة" لأي حاجة تانية (البرنامج بيتجاهلها، وبتنفع لما نظبط الحساسية).
# -Phrase: كلمة النداء، وممكن أكتر من صيغة بينهم | زي "hey billy|ya billy".
# -Wav للاختبار: بيسمع من ملف بدل المايك، ويخرج لما الملف يخلص.
param([string]$Phrase, [double]$Min = 0.3, [string]$Wav)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech

$culture = [Globalization.CultureInfo]'en-US'
$engine = New-Object System.Speech.Recognition.SpeechRecognitionEngine $culture
# المحرك مايتعلّمش من اللي بيسمعه: كان بيتعوّد يحسب الكلام العادي نداء، والغلط بيزيد مع الوقت
$engine.UpdateRecognizerSetting('AdaptationOn', 0)
# أي تخمين لكلمة النداء يوصل هنا بثقته من غير ما المحرك يرفضه من عنده، و-Min هو اللي يحكم
$engine.UpdateRecognizerSetting('CFGConfidenceRejectionThreshold', 0)

function Add-Phrases($name, $phrases) {
  $choices = New-Object System.Speech.Recognition.Choices
  $choices.Add([string[]]$phrases)
  $builder = New-Object System.Speech.Recognition.GrammarBuilder $choices
  $builder.Culture = $culture
  $grammar = New-Object System.Speech.Recognition.Grammar $builder
  $grammar.Name = $name
  $engine.LoadGrammar($grammar)
}

$wake = $Phrase -split '\|'
Add-Phrases 'wake' $wake
# جمل تمويه: الكلام العادي بيتطابق معاها بدل ما المحرك يحسبه كلمة النداء غصب (من غير أي جملة هي نفسها كلمة النداء)
Add-Phrases 'other' (@('hello', 'okay', 'yes', 'no', 'really', 'thank you', 'good morning', 'the bill', 'call him', 'open it', 'send it',
  'what time', 'come here', 'one moment', 'all right', 'how are you', 'see you', 'not now', 'the meeting', 'my phone',
  'hey there', 'hey buddy', 'hey you', 'billy') | Where-Object { $wake -notcontains $_ })
# إملاء حر جنب كلمة النداء: الكلام العادي (عربي أو إنجليزي) بيتحسب إملاء بدل ما المحرك يحشره في كلمة النداء.
# بالقياس على ربع ساعة كلام عادي النداء الغلط نزل من 64 مرة لـ 3، والتمن إن الثقة في النداء الصح بتقل (عشان كده -Min واطي)
# وإن لازم سكتة صغيرة بعد كلمة النداء.
$free = New-Object System.Speech.Recognition.DictationGrammar
$free.Name = 'other'
$engine.LoadGrammar($free)
if ($Wav) { $engine.SetInputToWaveFile($Wav) } else { $engine.SetInputToDefaultAudioDevice() }

# سمع متواصل: كل اللي المحرك يتعرف عليه بييجي كحدث، ولو السمع وقف (المايك اتشال، أو الملف خلص) بييجي حدث "done"
Register-ObjectEvent $engine SpeechRecognized -SourceIdentifier heard
Register-ObjectEvent $engine RecognizeCompleted -SourceIdentifier done
$engine.RecognizeAsync([System.Speech.Recognition.RecognizeMode]::Multiple)

while ($true) {
  $got = Wait-Event
  Remove-Event -EventIdentifier $got.EventIdentifier
  if ($got.SourceIdentifier -eq 'done') {
    if ($Wav) { break }
    [Console]::Error.WriteLine("microphone stopped. $($got.SourceEventArgs.Error.Message)")
    exit 1
  }
  $heard = $got.SourceEventArgs.Result
  $isWake = $heard.Grammar.Name -eq 'wake' -and $heard.Confidence -ge $Min
  [Console]::Out.WriteLine(('{0}|{1:0.00}|{2}' -f $(if ($isWake) { 'WAKE' } else { 'other' }), $heard.Confidence, $heard.Text))
}
