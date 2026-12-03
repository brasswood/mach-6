.PHONY: quick-test rapid-test

nightly:
	bash ./nightly.sh

quick-test:
	cargo quick-test
	cargo quick-test --no-default-features

rapid-test:
	cargo rapid-test
	cargo rapid-test --no-default-features