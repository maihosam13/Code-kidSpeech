
import os
from pathlib import Path

import main

BASE_DIR = Path(__file__).resolve().parent

REFERENCE = BASE_DIR / "r_reference.wav"
RECORDINGS = BASE_DIR / "recordings"

GOOD_DIST = main.GOOD_DIST
BAD_DIST = main.BAD_DIST


def test_recording(file_path, reference_embedding):
    try:
        audio = file_path.read_bytes()

        child_embedding = main.embed(
            main.load_audio(audio, "test recording")
        )

        distance = main.dtw_distance(
            child_embedding,
            reference_embedding
        )

        score = main.to_score(distance)

        if distance <= GOOD_DIST:
            prediction = "Correct"
        elif distance >= BAD_DIST:
            prediction = "Incorrect"
        else:
            prediction = "Uncertain"

        return distance, score, prediction

    except Exception as e:
        print(f"Error with {file_path.name}: {e}")
        return None, None, "Error"


def main_test():

    reference_embedding = main.ref_embedding(
        REFERENCE.read_bytes()
    )

    results = []

    for folder in ["correct", "incorrect"]:

        folder_path = RECORDINGS / folder

        for file_path in sorted(folder_path.glob("*.wav")):

            distance, score, prediction = test_recording(
                file_path,
                reference_embedding
            )

            expected = (
                "Correct" if folder == "correct"
                else "Incorrect"
            )

            if prediction == "Uncertain":
                status = "Uncertain"
            elif prediction == expected:
                status = "PASS"
            else:
                status = "FAIL"

            results.append({
                "file": file_path.name,
                "expected": expected,
                "distance": distance,
                "score": score,
                "prediction": prediction,
                "status": status
            })

    print("\n========== KIDSPEECH EVALUATION ==========\n")

    for result in results:

        print(
            f"{result['file']:20} | "
            f"Expected: {result['expected']:10} | "
            f"Distance: {result['distance']} | "
            f"Score: {result['score']} | "
            f"Prediction: {result['prediction']:10} | "
            f"{result['status']}"
        )

    valid = [
        r for r in results
        if r["status"] != "Error"
    ]

    correct_predictions = sum(
        r["status"] == "PASS" for r in valid
    )

    total = len(valid)

    accuracy = (
        correct_predictions / total * 100
        if total else 0
    )

    print("\n========== FINAL RESULTS ==========")
    print(f"Total recordings: {total}")
    print(f"Correct predictions: {correct_predictions}")
    print(f"Accuracy: {accuracy:.2f}%")

    print("\n===================================")


if __name__ == "__main__":
    main_test()
