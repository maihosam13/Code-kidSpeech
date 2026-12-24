"""
Looks at how the DISTANCE behaves on REAL recordings, so GOOD_DIST and BAD_DIST can be set honestly.
Nothing is assumed: if the method cannot tell correct from incorrect recordings, this tool says so.

Put WAV files in two folders (the child's real recordings, labelled by the speech therapist):
    recordings/correct/     the target sound said correctly
    recordings/incorrect/   the target sound said wrongly (or another sound)
and one clean reference recording of the same target:

    python calibrate.py --reference r_reference.wav --correct recordings/correct --incorrect recordings/incorrect

Do this for each target sound and each language. Use at least 10 recordings per folder.
"""
import argparse
import pathlib
import statistics
import sys

from main import dtw_distance, embed, load_audio  # loads the model once


def distances(reference_embedding, folder):
    result = []
    for path in sorted(pathlib.Path(folder).glob("*.wav")):
        try:
            child = embed(load_audio(path.read_bytes(), "recording"))
            result.append((path.name, dtw_distance(child, reference_embedding)))
        except Exception as error:  # a bad file must not stop the whole run
            print(f"  skipped {path.name}: {error}")
    return result


def describe(name, values):
    values = sorted(values)
    print(f"{name}: n={len(values)}  min={values[0]:.3f}  median={statistics.median(values):.3f}  max={values[-1]:.3f}")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--reference", required=True)
    parser.add_argument("--correct", required=True)
    parser.add_argument("--incorrect", required=True)
    args = parser.parse_args()

    reference = embed(load_audio(pathlib.Path(args.reference).read_bytes(), "reference recording"))
    correct = distances(reference, args.correct)
    incorrect = distances(reference, args.incorrect)

    if len(correct) < 3 or len(incorrect) < 3:
        print("Not enough recordings. Use at least 3 in each folder (10 or more is much better).")
        sys.exit(1)

    c = [d for _, d in correct]
    i = [d for _, d in incorrect]
    print()
    describe("correct  ", c)
    describe("incorrect", i)

    # chance that a random correct recording is CLOSER to the reference than a random incorrect one
    wins = sum((x < y) + 0.5 * (x == y) for x in c for y in i) / (len(c) * len(i))
    print(f"\nSeparation: {wins:.2f}   (0.50 = no better than chance, 1.00 = perfect)")

    if wins < 0.75:
        print("\nThis method does NOT separate these recordings well enough.")
        print("Do not show this score to families as pronunciation accuracy for this target.")
        print("Try: more / cleaner references, a different layer (LAYER in main.py), or another model.")
        sys.exit(2)

    good = statistics.median(c)
    bad = statistics.median(i)
    print(f"\nSuggested thresholds:  GOOD_DIST={good:.2f}   BAD_DIST={bad:.2f}")
    print('Set them for the AI service:  $env:GOOD_DIST="%.2f"; $env:BAD_DIST="%.2f"' % (good, bad))
    print("Check again with NEW recordings that were not used here before trusting them.")


if __name__ == "__main__":
    main()
